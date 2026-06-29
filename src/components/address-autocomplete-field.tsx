"use client";

import {
  KeyboardEvent,
  RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type {
  AddressAutocompleteSelection,
  AddressAutocompleteSuggestion,
} from "@/lib/address-autocomplete";
import { withPortalDataTimeout } from "@/lib/portal-async";
import { supabase } from "@/lib/supabase";

type AddressAutocompleteFieldProps = {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  onAddressSelect?: (selection: AddressAutocompleteSelection) => void;
  inputRef?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  inputClassName: string;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  multiline?: boolean;
  autoComplete?: string;
  disabled?: boolean;
};

type SuggestionPayload = {
  configured?: boolean;
  suggestions?: AddressAutocompleteSuggestion[];
  error?: string;
};

type DetailsPayload = {
  address?: AddressAutocompleteSelection;
  error?: string;
};

function cleanValue(value: string | null | undefined) {
  return (value || "").replace(/\s+/g, " ").trim();
}

async function getAddressAutocompleteHeaders(label: string) {
  const {
    data: { session },
  } = await withPortalDataTimeout(supabase.auth.getSession(), `${label} session`);

  const headers = new Headers();
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  }
  return headers;
}

export default function AddressAutocompleteField({
  id,
  name,
  value,
  onChange,
  onAddressSelect,
  inputRef,
  inputClassName,
  placeholder,
  required,
  rows = 3,
  multiline = false,
  autoComplete = "street-address",
  disabled = false,
}: AddressAutocompleteFieldProps) {
  const fallbackId = useId();
  const fieldId = id || fallbackId;
  const listId = `${fieldId}-address-suggestions`;
  const localInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [suggestions, setSuggestions] = useState<AddressAutocompleteSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [autocompleteAvailable, setAutocompleteAvailable] = useState(true);
  const latestRequestRef = useRef(0);

  function setFieldRef(node: HTMLInputElement | HTMLTextAreaElement | null) {
    localInputRef.current = node;
    if (inputRef && "current" in inputRef) {
      inputRef.current = node;
    }
  }

  useEffect(() => {
    const query = cleanValue(value);
    if (disabled || !autocompleteAvailable || query.length < 3) {
      setSuggestions([]);
      setOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    const requestId = latestRequestRef.current + 1;
    latestRequestRef.current = requestId;
    const abortController = new AbortController();

    const timeout = window.setTimeout(() => {
      setLoading(true);
      void (async () => {
        try {
          const headers = await getAddressAutocompleteHeaders("Address autocomplete");
          const response = await withPortalDataTimeout(
            fetch(`/api/address-autocomplete?input=${encodeURIComponent(query)}`, {
              cache: "no-store",
              headers,
              signal: abortController.signal,
            }),
            "Address autocomplete"
          );

          if (requestId !== latestRequestRef.current) return;

          const payload = (await response.json().catch(() => ({}))) as SuggestionPayload;
          if (payload.configured === false) {
            setAutocompleteAvailable(false);
            setSuggestions([]);
            setOpen(false);
            return;
          }

          if (!response.ok || payload.error) {
            setSuggestions([]);
            setOpen(false);
            return;
          }

          const nextSuggestions = payload.suggestions ?? [];
          setSuggestions(nextSuggestions);
          setOpen(nextSuggestions.length > 0);
          setHighlightedIndex(nextSuggestions.length > 0 ? 0 : -1);
        } catch {
          if (!abortController.signal.aborted) {
            setSuggestions([]);
            setOpen(false);
          }
        } finally {
          if (requestId === latestRequestRef.current) {
            setLoading(false);
          }
        }
      })();
    }, 220);

    return () => {
      window.clearTimeout(timeout);
      abortController.abort();
    };
  }, [autocompleteAvailable, disabled, value]);

  async function selectSuggestion(suggestion: AddressAutocompleteSuggestion) {
    onChange(suggestion.label);
    setOpen(false);
    setSuggestions([]);
    setHighlightedIndex(-1);

    if (!onAddressSelect) return;

    try {
      const headers = await getAddressAutocompleteHeaders("Address details");
      const response = await withPortalDataTimeout(
        fetch(`/api/address-autocomplete?placeId=${encodeURIComponent(suggestion.placeId)}`, {
          cache: "no-store",
          headers,
        }),
        "Address details"
      );
      const payload = (await response.json().catch(() => ({}))) as DetailsPayload;
      if (response.ok && payload.address) {
        onAddressSelect(payload.address);
      }
    } catch (error) {
      console.warn("Address detail selection failed:", error);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (!open || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === "Enter" && highlightedIndex >= 0) {
      event.preventDefault();
      void selectSuggestion(suggestions[highlightedIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const sharedProps = {
    id: fieldId,
    name,
    ref: setFieldRef,
    value,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
    onFocus: () => {
      if (suggestions.length > 0) setOpen(true);
    },
    onBlur: () => {
      window.setTimeout(() => setOpen(false), 160);
    },
    onKeyDown: handleKeyDown,
    className: inputClassName,
    placeholder,
    required,
    autoComplete,
    disabled,
    role: "combobox",
    "aria-autocomplete": "list" as const,
    "aria-controls": listId,
    "aria-expanded": open,
  };

  return (
    <div className="relative">
      {multiline ? (
        <textarea {...sharedProps} rows={rows} />
      ) : (
        <input {...sharedProps} type="text" />
      )}

      {open ? (
        <div
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto border border-[var(--line-soft)] bg-white shadow-[0_12px_30px_rgba(15,23,42,0.16)]"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.placeId}
              type="button"
              role="option"
              aria-selected={index === highlightedIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => void selectSuggestion(suggestion)}
              className={`block w-full border-b border-[var(--line-soft)] px-3 py-2.5 text-left text-sm last:border-b-0 ${
                index === highlightedIndex ? "bg-[var(--panel-alt)]" : "bg-white hover:bg-[var(--panel-alt)]"
              }`}
            >
              <span className="block font-semibold text-[var(--ink-strong)]">
                {suggestion.mainText}
              </span>
              {suggestion.secondaryText ? (
                <span className="mt-0.5 block text-xs text-[var(--ink-muted)]">
                  {suggestion.secondaryText}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <span className="pointer-events-none absolute right-3 top-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
          Searching
        </span>
      ) : null}
    </div>
  );
}
