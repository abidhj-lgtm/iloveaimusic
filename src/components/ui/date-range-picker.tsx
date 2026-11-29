"use client";

import React, { useState } from "react";
import { PRESET_RANGES, type ComparisonMode } from "@/lib/analytics";

interface DateRangePickerProps {
  preset: string;
  compare: ComparisonMode;
  onPresetChange: (preset: string) => void;
  onCompareChange: (compare: ComparisonMode) => void;
  onCustomRange?: (from: string, to: string) => void;
}

export function DateRangePicker({ preset, compare, onPresetChange, onCompareChange, onCustomRange }: DateRangePickerProps) {
  const [showCustom, setShowCustom] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  return (
    <div className="adm-drp">
      <select
        className="adm-select"
        value={showCustom ? "custom" : preset}
        onChange={(e) => {
          if (e.target.value === "custom") setShowCustom(true);
          else { setShowCustom(false); onPresetChange(e.target.value); }
        }}
        aria-label="Date range"
      >
        {Object.entries(PRESET_RANGES).map(([key, range]) => (
          <option key={key} value={key}>{range.label}</option>
        ))}
        <option value="custom">Custom range…</option>
      </select>

      {showCustom && (
        <span className="adm-drp-custom">
          <input type="date" className="adm-input" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <span className="adm-drp-to">to</span>
          <input type="date" className="adm-input" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <button
            className="adm-btn primary sm"
            disabled={!from || !to}
            onClick={() => { if (from && to && onCustomRange) { onCustomRange(from, to); setShowCustom(false); } }}
          >
            Apply
          </button>
        </span>
      )}

      <select className="adm-select" value={compare} onChange={(e) => onCompareChange(e.target.value as ComparisonMode)} aria-label="Comparison">
        <option value="none">No comparison</option>
        <option value="previous">vs previous period</option>
        <option value="yoy">vs last year</option>
      </select>
    </div>
  );
}