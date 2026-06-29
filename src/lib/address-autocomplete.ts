export type AddressAutocompleteSuggestion = {
  placeId: string;
  label: string;
  mainText: string;
  secondaryText: string;
};

export type AddressAutocompleteSelection = {
  placeId: string;
  label: string;
  streetAddress: string;
  city: string;
  state: string;
  postalCode: string;
  formattedAddress: string;
};

export function formatAddressSelectionForSingleField(selection: AddressAutocompleteSelection) {
  const streetAddress = selection.streetAddress || selection.formattedAddress || selection.label;
  return [streetAddress, selection.city, selection.state].filter(Boolean).join(", ");
}
