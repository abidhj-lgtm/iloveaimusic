// src/components/ui/date-range-picker.tsx
"use client";

import React, { useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";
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
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const handleCustomSubmit = () => {
    if (customFrom && customTo && onCustomRange) {
      onCustomRange(customFrom, customTo);
      setShowCustom(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* Preset Dropdown */}
      <div className="relative">
        <select
          value={showCustom ? "custom" : preset}
          onChange={(e) => {
            if (e.target.value === "custom") setShowCustom(true);
            else onPresetChange(e.target.value);
          }}
          className="h-9 pl-3 pr-8 rounded-lg border border-[#2c2447] bg-[#130f22] text-[#f3eeff] text-sm font-semibold cursor-pointer appearance-none focus:outline-none focus:border-[#8b5cf6]"
        >
          {Object.entries(PRESET_RANGES).map(([key, range]) => (
            <option key={key} value={key}>{range.label}</option>
          ))}
          <option value="custom">Custom Range...</option>
        </select>
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a6f9c] pointer-events-none" />
      </div>

      {/* Custom Range Inputs */}
      {showCustom && (
        <div className="flex items-center gap-2 bg-[#130f22] border border-[#2c2447] rounded-lg p-1.5 animate-in fade-in slide-in-from-top-2">
          <input
            type="date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="bg-transparent text-sm text-[#f3eeff] focus:outline-none"
          />
          <span className="text-[#7a6f9c] text-xs">to</span>
          <input
            type="date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="bg-transparent text-sm text-[#f3eeff] focus:outline-none"
          />
          <button onClick={handleCustomSubmit} className="ml-2 px-3 py-1 bg-[#8b5cf6] hover:bg-[#7c3aed] text-white text-xs font-bold rounded-md transition-colors">
            Apply
          </button>
        </div>
      )}

      {/* Comparison Toggle */}
      <div className="h-6 w-px bg-[#2c2447] mx-1" />
      
      <div className="relative">
        <select
          value={compare}
          onChange={(e) => onCompareChange(e.target.value as ComparisonMode)}
          className="h-9 pl-3 pr-8 rounded-lg border border-[#2c2447] bg-[#130f22] text-[#f3eeff] text-sm font-semibold cursor-pointer appearance-none focus:outline-none focus:border-[#8b5cf6]"
        >
          <option value="none">No comparison</option>
          <option value="previous">vs Previous Period</option>
          <option value="yoy">vs Year Over Year</option>
        </select>
        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a6f9c] pointer-events-none" />
      </div>
    </div>
  );
}