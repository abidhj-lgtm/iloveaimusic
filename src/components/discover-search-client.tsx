"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Clock } from "lucide-react";

export function DiscoverSearchEnhanced({ defaultValue = "" }: { defaultValue?: string }) {
  const [query, setQuery] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load recent searches from localStorage
  useEffect(() => {
    const stored = localStorage.getItem("recent_searches");
    if (stored) {
      setRecentSearches(JSON.parse(stored));
    }
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    // Save to recent searches
    const updated = [query, ...recentSearches.filter(s => s !== query)].slice(0, 5);
    setRecentSearches(updated);
    localStorage.setItem("recent_searches", JSON.stringify(updated));

    // Navigate
    router.push(`/discover?q=${encodeURIComponent(query)}`);
    setShowDropdown(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    setShowDropdown(value.length > 0 || recentSearches.length > 0);
    
    // Debounced API call for suggestions (you can implement this later)
    if (value.length > 2) {
      // fetchSuggestions(value);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="search-enhanced">
      <div className="search-input-container">
        <Search size={18} className="search-icon" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => setShowDropdown(true)}
          placeholder="Search tracks, artists, styles, moods..."
          autoComplete="off"
          className="search-input"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            className="clear-button"
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div ref={dropdownRef} className="search-dropdown">
          {query.length === 0 && recentSearches.length > 0 && (
            <div className="dropdown-section">
              <div className="dropdown-header">
                <Clock size={14} />
                <span>Recent searches</span>
              </div>
              {recentSearches.map((search, i) => (
                <button
                  key={i}
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setQuery(search);
                    setShowDropdown(false);
                    router.push(`/discover?q=${encodeURIComponent(search)}`);
                  }}
                >
                  <Clock size={14} />
                  <span>{search}</span>
                </button>
              ))}
              <button
                type="button"
                className="dropdown-item clear-history"
                onClick={() => {
                  setRecentSearches([]);
                  localStorage.removeItem("recent_searches");
                }}
              >
                Clear history
              </button>
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="dropdown-section">
              <div className="dropdown-header">Suggestions</div>
              {suggestions.map((suggestion, i) => (
                <button
                  key={i}
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    setQuery(suggestion);
                    setShowDropdown(false);
                    router.push(`/discover?q=${encodeURIComponent(suggestion)}`);
                  }}
                >
                  <Search size={14} />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </form>
  );
}