"use client";

import React, { useState, useRef, useEffect, useId } from "react";

export interface DropdownOptionGroup {
  group: string;
  items: string[];
}

interface CustomDropdownProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  options?: string[];
  groups?: DropdownOptionGroup[];
  searchable?: boolean;
  className?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export default function CustomDropdown({
  id,
  value,
  onChange,
  placeholder = "Select an option",
  options = [],
  groups = [],
  searchable = false,
  className = "",
  compact = false,
  ariaLabel,
}: CustomDropdownProps) {
  const generatedId = useId();
  const buttonId = id ?? generatedId;
  const listboxId = `${buttonId}-listbox`;

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      if (searchable) {
        setTimeout(() => searchInputRef.current?.focus(), 20);
      }
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, searchable]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredGroups =
    groups.length > 0
      ? groups
          .map((g) => ({
            group: g.group,
            items: g.items.filter(
              (item) =>
                !normalizedQuery ||
                item.toLowerCase().includes(normalizedQuery) ||
                g.group.toLowerCase().includes(normalizedQuery)
            ),
          }))
          .filter((g) => g.items.length > 0)
      : [];

  const filteredFlatOptions =
    groups.length === 0
      ? options.filter(
          (item) =>
            !normalizedQuery || item.toLowerCase().includes(normalizedQuery)
        )
      : [];

  const handleSelect = (selectedValue: string) => {
    onChange(selectedValue);
    setIsOpen(false);
    setSearchQuery("");
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between text-left rounded-[10px] border border-slate-200 bg-white transition-all focus:border-[#162338] focus:outline-none focus:ring-3 focus:ring-[#162338]/12 cursor-pointer ${
          compact ? "h-[38px] px-3.5 text-xs" : "h-[46px] px-4 text-[14px]"
        } ${value ? "text-slate-900 font-medium" : "text-slate-600"}`}
      >
        <span className="truncate pr-2">{value || placeholder}</span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[#162338]" : ""
          }`}
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-[0_16px_40px_rgba(15,26,44,0.16)] overflow-hidden"
        >
          {searchable && (
            <div className="p-2 border-b border-slate-100 bg-slate-50/70">
              <div className="relative">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                >
                  <path
                    fillRule="evenodd"
                    d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                    clipRule="evenodd"
                  />
                </svg>
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter locations..."
                  className="w-full h-8 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#162338] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto py-1.5 divide-y divide-slate-100">
            {groups.length > 0 ? (
              filteredGroups.length > 0 ? (
                filteredGroups.map((groupObj) => (
                  <div key={groupObj.group} className="py-1">
                    <div className="px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#243b5a]/70">
                      {groupObj.group}
                    </div>
                    {groupObj.items.map((item) => {
                      const isSelected = item === value;
                      return (
                        <button
                          key={item}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelect(item)}
                          className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs sm:text-[13px] transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-[#162338]/8 font-semibold text-[#162338]"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="truncate">{item}</span>
                          {isSelected && (
                            <span className="text-[#c89d3c] font-bold ml-2">
                              ✓
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              ) : (
                <div className="px-4 py-3 text-xs text-slate-400 text-center">
                  No matching campus locations found.
                </div>
              )
            ) : filteredFlatOptions.length > 0 ? (
              <div className="py-0.5">
                {filteredFlatOptions.map((item) => {
                  const isSelected = item === value;
                  return (
                    <button
                      key={item}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(item)}
                      className={`w-full flex items-center justify-between px-3.5 py-2 text-left text-xs sm:text-[13px] transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#162338]/8 font-semibold text-[#162338]"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{item}</span>
                      {isSelected && (
                        <span className="text-[#c89d3c] font-bold ml-2">✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="px-4 py-3 text-xs text-slate-400 text-center">
                No options available.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
