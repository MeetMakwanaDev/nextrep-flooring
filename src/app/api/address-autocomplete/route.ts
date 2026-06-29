import { NextRequest } from "next/server";
import { requirePortalRequestRole } from "@/lib/server-portal-auth";
import { privateJsonResponse } from "@/lib/server-response";
import type {
  AddressAutocompleteSelection,
  AddressAutocompleteSuggestion,
} from "@/lib/address-autocomplete";

export const runtime = "nodejs";

const AUTOCOMPLETE_ENDPOINT = "https://places.googleapis.com/v1/places:autocomplete";
const PLACE_DETAILS_ENDPOINT = "https://places.googleapis.com/v1/places";
const AUTOCOMPLETE_FIELD_MASK =
  "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat";
const PLACE_DETAILS_FIELD_MASK = "id,formattedAddress,addressComponents";
const MAX_INPUT_LENGTH = 160;

type GooglePlacePrediction = {
  placeId?: string;
  text?: { text?: string | null } | null;
  structuredFormat?: {
    mainText?: { text?: string | null } | null;
    secondaryText?: { text?: string | null } | null;
  } | null;
};

type GoogleAutocompleteResponse = {
  suggestions?: Array<{
    placePrediction?: GooglePlacePrediction | null;
  }> | null;
  error?: { message?: string | null } | null;
};

type GoogleAddressComponent = {
  longText?: string | null;
  shortText?: string | null;
  types?: string[] | null;
};

type GooglePlaceDetailsResponse = {
  id?: string | null;
  formattedAddress?: string | null;
  addressComponents?: GoogleAddressComponent[] | null;
  error?: { message?: string | null } | null;
};

function getGooglePlacesApiKey() {
  return (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_PLACES_API_KEY ||
    ""
  ).trim();
}

function cleanValue(value: string | null | undefined) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function findComponent(
  components: GoogleAddressComponent[],
  type: string,
  text: "long" | "short" = "long"
) {
  const component = components.find((item) => item.types?.includes(type));
  return cleanValue(text === "short" ? component?.shortText : component?.longText);
}

function buildStreetAddress(components: GoogleAddressComponent[]) {
  const streetNumber = findComponent(components, "street_number");
  const route = findComponent(components, "route");
  const subpremise = findComponent(components, "subpremise");
  const street = [streetNumber, route].filter(Boolean).join(" ");
  return [street, subpremise ? `Unit ${subpremise}` : ""].filter(Boolean).join(" ");
}

function mapPrediction(prediction: GooglePlacePrediction | null | undefined): AddressAutocompleteSuggestion | null {
  const placeId = cleanValue(prediction?.placeId);
  const label = cleanValue(prediction?.text?.text);
  if (!placeId || !label) return null;

  return {
    placeId,
    label,
    mainText: cleanValue(prediction?.structuredFormat?.mainText?.text) || label,
    secondaryText: cleanValue(prediction?.structuredFormat?.secondaryText?.text),
  };
}

function mapPlaceDetails(place: GooglePlaceDetailsResponse, placeId: string): AddressAutocompleteSelection {
  const components = place.addressComponents ?? [];
  const formattedAddress = cleanValue(place.formattedAddress);
  const city =
    findComponent(components, "locality") ||
    findComponent(components, "postal_town") ||
    findComponent(components, "administrative_area_level_3") ||
    findComponent(components, "sublocality");

  return {
    placeId: cleanValue(place.id) || placeId,
    label: formattedAddress,
    streetAddress: buildStreetAddress(components) || formattedAddress,
    city,
    state: findComponent(components, "administrative_area_level_1", "short"),
    postalCode: findComponent(components, "postal_code"),
    formattedAddress,
  };
}

async function getPredictions(input: string, apiKey: string) {
  const response = await fetch(AUTOCOMPLETE_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": AUTOCOMPLETE_FIELD_MASK,
    },
    body: JSON.stringify({
      input,
      includedRegionCodes: ["us"],
      languageCode: "en",
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as GoogleAutocompleteResponse;

  if (!response.ok) {
    return {
      ok: false as const,
      status: response.status,
      error: cleanValue(payload.error?.message) || "Address suggestions could not be loaded.",
    };
  }

  return {
    ok: true as const,
    suggestions: (payload.suggestions ?? [])
      .map((item) => mapPrediction(item.placePrediction))
      .filter((item): item is AddressAutocompleteSuggestion => Boolean(item))
      .slice(0, 6),
  };
}

async function getPlaceDetails(placeId: string, apiKey: string) {
  const response = await fetch(`${PLACE_DETAILS_ENDPOINT}/${encodeURIComponent(placeId)}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": PLACE_DETAILS_FIELD_MASK,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as GooglePlaceDetailsResponse;

  if (!response.ok) {
    return {
      ok: false as const,
      status: response.status,
      error: cleanValue(payload.error?.message) || "Address details could not be loaded.",
    };
  }

  return {
    ok: true as const,
    address: mapPlaceDetails(payload, placeId),
  };
}

export async function GET(request: NextRequest) {
  const auth = await requirePortalRequestRole(request, "read_only");
  if (!auth.ok) {
    return privateJsonResponse({ error: auth.error }, { status: auth.status });
  }

  const apiKey = getGooglePlacesApiKey();
  if (!apiKey) {
    return privateJsonResponse(
      { configured: false, suggestions: [] }
    );
  }

  const input = cleanValue(request.nextUrl.searchParams.get("input")).slice(0, MAX_INPUT_LENGTH);
  const placeId = cleanValue(request.nextUrl.searchParams.get("placeId"));

  try {
    if (placeId) {
      const result = await getPlaceDetails(placeId, apiKey);
      if (!result.ok) return privateJsonResponse({ error: result.error }, { status: result.status });
      return privateJsonResponse({ address: result.address });
    }

    if (input.length < 3) {
      return privateJsonResponse({ suggestions: [] });
    }

    const result = await getPredictions(input, apiKey);
    if (!result.ok) return privateJsonResponse({ error: result.error }, { status: result.status });
    return privateJsonResponse({ suggestions: result.suggestions });
  } catch (error) {
    console.error("Address autocomplete route error:", error);
    return privateJsonResponse({ error: "Address autocomplete failed." }, { status: 500 });
  }
}
