"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface CurrencyInputProps {
  id?: string;
  value: string; // raw digits string, e.g. "400000" or ""
  onChange: (rawDigits: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function formatThousands(rawDigits: string): string {
  if (!rawDigits) return "";
  const cleaned = rawDigits.replace(/\D/g, "");
  if (!cleaned) return "";
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return "";
  return new Intl.NumberFormat("id-ID").format(num);
}

export function formatIndonesianUnit(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return "";
  if (amount >= 1_000_000_000) {
    const val = amount / 1_000_000_000;
    return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(val)} miliar`;
  }
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(val)} juta`;
  }
  if (amount >= 1_000) {
    const val = amount / 1_000;
    return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(val)} ribu`;
  }
  return `${new Intl.NumberFormat("id-ID").format(amount)} rupiah`;
}

function parseShorthand(input: string): string | null {
  const trimmed = input.trim().toLowerCase().replace(/\s+/g, "");
  const match = trimmed.match(/^(\d+(?:[.,]\d+)?)(k|rb|ribu|jt|juta|m)$/);
  if (!match) return null;
  const num = Number(match[1].replace(",", "."));
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = match[2];
  const multiplier =
    unit === "k" || unit === "rb" || unit === "ribu" ? 1_000 : 1_000_000;
  return String(Math.round(num * multiplier));
}

export function CurrencyInput({
  id,
  value,
  onChange,
  placeholder = "Contoh: 400.000 atau 50rb",
  required,
  className,
}: CurrencyInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const displayValue = draft !== null ? draft : formatThousands(value);
  const numericValue = Number(value || "0");
  const unitHint = numericValue > 0 ? formatIndonesianUnit(numericValue) : "";

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    // Allow user to type shorthand like "50k", "50rb", "1,5jt"
    if (/[a-zA-Z,]/.test(raw)) {
      setDraft(raw);
      const parsed = parseShorthand(raw);
      if (parsed) {
        onChange(parsed);
      }
      return;
    }

    setDraft(null);
    const digits = raw.replace(/\D/g, "");
    onChange(digits);
  }

  function handleBlur() {
    if (draft !== null) {
      const parsed = parseShorthand(draft);
      if (parsed) {
        onChange(parsed);
      } else {
        onChange(draft.replace(/\D/g, ""));
      }
      setDraft(null);
    }
  }

  return (
    <div>
      <div className="relative">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--text-secondary)]"
        >
          Rp
        </span>
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          required={required}
          value={displayValue}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={cn("tabular-nums pl-9 text-base", className)}
        />
      </div>
      {unitHint && (
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Rp {formatThousands(value)} ({unitHint})
        </p>
      )}
    </div>
  );
}
