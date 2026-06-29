"use client";

import { useRouter } from "next/navigation";
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";

type PortalSearchItem = {
  label: string;
  detail: string;
  category: string;
  href: string;
  priority: number;
};

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function isLikelyJobSearchTerm(value: string) {
  const term = normalize(value);
  if (!term) return false;

  if (/^(job|po|wo|work\s*order)\s*[-#:]*\s*\d{3,}/i.test(term)) return true;

  const compactTerm = term.replace(/\s+/g, "");
  const withoutLeadingHash = compactTerm.replace(/^#/, "");
  if (/^\d{4,7}$/.test(withoutLeadingHash)) return true;
  if (/^\d{4,7}-[a-z0-9]+$/i.test(withoutLeadingHash)) return true;

  return false;
}

export default function GlobalPortalSearch({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => {
    const term = normalize(query);
    if (!term) return [];

    const encodedTerm = encodeURIComponent(query.trim());
    const likelyJobSearch = isLikelyJobSearchTerm(query);
    const searchTargets: PortalSearchItem[] = [
      {
        label: `Find customer: "${query.trim()}"`,
        detail: "Open Customer Hub with this search filled in",
        category: "Customers",
        href: `/customers?search=${encodedTerm}`,
        priority: likelyJobSearch ? 1 : 0,
      },
      {
        label: `Find job: "${query.trim()}"`,
        detail: "Open All Jobs with this search filled in",
        category: "Jobs",
        href: `/jobs?view=all&search=${encodedTerm}`,
        priority: likelyJobSearch ? 0 : 1,
      },
    ];

    return searchTargets
      .sort((left, right) => left.priority - right.priority)
      .slice(0, 2);
  }, [query]);

  const visibleActiveIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : 0;
  const showResults = open && results.length > 0;

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, [open]);

  function openResult(item: PortalSearchItem) {
    setQuery("");
    setOpen(false);
    setActiveIndex(0);
    router.push(item.href);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (results.length > 0 ? (current + 1) % results.length : 0));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (results.length > 0 ? (current - 1 + results.length) % results.length : 0));
      return;
    }

    if (event.key === "Enter" && showResults) {
      event.preventDefault();
      const item = results[visibleActiveIndex];
      if (item) openResult(item);
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <div className="flex h-9 items-center rounded-[4px] border border-[var(--line-soft)] bg-white focus-within:border-[var(--line-strong)] lg:w-[22rem]">
        <label htmlFor="global-portal-search" className="sr-only">
          Global portal search
        </label>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-3 h-4 w-4 text-[var(--ink-muted)]" fill="none">
          <path
            d="m20 20-4.2-4.2m1.7-5A6.7 6.7 0 1 1 4 10.8a6.7 6.7 0 0 1 13.5 0Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <input
          ref={inputRef}
          id="global-portal-search"
          type="search"
          role="combobox"
          aria-expanded={showResults}
          aria-controls="global-portal-search-results"
          aria-activedescendant={showResults ? `global-portal-search-result-${visibleActiveIndex}` : undefined}
          autoComplete="off"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(Boolean(query.trim()))}
          onKeyDown={handleKeyDown}
          placeholder="Search customers, jobs..."
          className="h-full w-full border-0 bg-transparent px-2.5 py-1.5 text-[13px] text-[var(--ink-strong)] outline-none placeholder:text-[var(--ink-muted)]"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setOpen(false);
              setActiveIndex(0);
            }}
            className="mr-1.5 rounded-[4px] px-2 py-1 text-[11px] font-semibold text-[var(--ink-muted)] hover:bg-[var(--panel-alt)] hover:text-[var(--ink-strong)]"
          >
            Clear
          </button>
        ) : null}
      </div>

      {showResults ? (
        <div
          id="global-portal-search-results"
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+0.45rem)] z-50 overflow-hidden rounded-[5px] border border-[var(--line-soft)] bg-white shadow-[0_18px_48px_rgba(15,23,42,0.14)]"
        >
          <div className="border-b border-[var(--line-soft)] bg-[var(--panel-alt)] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-muted)]">
            Search customer or job
          </div>
          {results.map((item, index) => (
            <button
              id={`global-portal-search-result-${index}`}
              key={`${item.category}-${item.label}`}
              type="button"
              role="option"
              aria-selected={index === visibleActiveIndex}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => openResult(item)}
              className={`grid w-full grid-cols-[96px_1fr_auto] items-center gap-3 border-b border-[var(--line-soft)] px-4 py-3 text-left last:border-b-0 hover:bg-[var(--panel-alt)] ${
                index === visibleActiveIndex ? "bg-[var(--panel-alt)]" : ""
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--ink-muted)]">
                {item.category}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[var(--ink-strong)]">{item.label}</span>
                <span className="mt-0.5 block truncate text-xs text-[var(--ink-muted)]">{item.detail}</span>
              </span>
              <span className="hidden rounded-[5px] border border-[var(--line-soft)] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-soft)] sm:inline">
                Open
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
