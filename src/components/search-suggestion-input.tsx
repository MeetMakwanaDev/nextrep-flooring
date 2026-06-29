"use client";

import { KeyboardEvent, useEffect, useRef, useState } from "react";

export type SearchSuggestion = {
  value: string;
  category?: string;
  detail?: string;
  href?: string;
  key?: string;
};

type SearchSuggestionInputProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: SearchSuggestion[];
  placeholder: string;
  className?: string;
  inputClassName?: string;
  clearLabel?: string;
  onSelectSuggestion?: (suggestion: SearchSuggestion) => void;
};

const DEFAULT_INPUT_CLASS =
  "w-full rounded-[6px] border border-[var(--line-soft)] bg-white px-3 py-2.5 text-sm text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--line-strong)]";

export default function SearchSuggestionInput({
  id,
  value,
  onChange,
  suggestions,
  placeholder,
  className = "",
  inputClassName = DEFAULT_INPUT_CLASS,
  clearLabel = "Clear",
  onSelectSuggestion,
}: SearchSuggestionInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const blurTimerRef = useRef<number | null>(null);
  const showSuggestions = open && suggestions.length > 0;
  const visibleActiveIndex = showSuggestions ? Math.min(activeIndex, suggestions.length - 1) : 0;

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    };
  }, []);

  function clearBlurTimer() {
    if (blurTimerRef.current) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
  }

  function selectSuggestion(suggestion: SearchSuggestion) {
    onChange(suggestion.value);
    setOpen(false);
    onSelectSuggestion?.(suggestion);
  }

  function clearSearch() {
    onChange("");
    setOpen(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }

    if (!suggestions.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (showSuggestions ? (current + 1) % suggestions.length : 0));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) =>
        showSuggestions ? (current - 1 + suggestions.length) % suggestions.length : suggestions.length - 1
      );
      return;
    }

    if (event.key === "Enter" && showSuggestions) {
      const activeSuggestion = suggestions[visibleActiveIndex];

      if (activeSuggestion) {
        event.preventDefault();
        selectSuggestion(activeSuggestion);
      }
    }
  }

  return (
    <div className={`relative ${className}`}>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
        aria-controls={`${id}-suggestions`}
        aria-activedescendant={showSuggestions ? `${id}-suggestion-${visibleActiveIndex}` : undefined}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => {
          clearBlurTimer();
          setOpen(true);
        }}
        onBlur={() => {
          blurTimerRef.current = window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        placeholder={placeholder}
        className={`${inputClassName} ${value ? "pr-16" : ""}`}
      />
      {value ? (
        <button
          type="button"
          onMouseDown={(event) => {
            event.preventDefault();
            clearSearch();
          }}
          onClick={clearSearch}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] border border-[var(--line-soft)] bg-white px-2 py-1 text-xs font-semibold text-[var(--ink-soft)]"
        >
          {clearLabel}
        </button>
      ) : null}
      {showSuggestions ? (
        <div
          id={`${id}-suggestions`}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+0.35rem)] z-30 max-h-80 overflow-y-auto rounded-[7px] border border-[var(--line-soft)] bg-white shadow-[0_18px_40px_rgba(15,23,42,0.12)]"
        >
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion.key ?? `${suggestion.category ?? "Suggestion"}-${suggestion.value}`}
              id={`${id}-suggestion-${index}`}
              type="button"
              role="option"
              aria-selected={index === visibleActiveIndex}
              onMouseDown={(event) => {
                event.preventDefault();
                selectSuggestion(suggestion);
              }}
              onClick={() => selectSuggestion(suggestion)}
              onMouseEnter={() => setActiveIndex(index)}
              className={`grid w-full grid-cols-[88px_1fr] gap-3 border-b border-[var(--line-soft)] px-3 py-2 text-left last:border-b-0 hover:bg-[var(--panel-alt)] focus:bg-[var(--panel-alt)] focus:outline-none ${
                index === visibleActiveIndex ? "bg-[var(--panel-alt)]" : ""
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                {suggestion.category || "Match"}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[var(--ink-strong)]">
                  {suggestion.value}
                </span>
                {suggestion.detail ? (
                  <span className="mt-0.5 block truncate text-xs text-[var(--ink-muted)]">
                    {suggestion.detail}
                  </span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
