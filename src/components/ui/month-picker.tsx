"use client";

import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthLabel, getCurrentMonthIso } from "@/lib/format";
import { cn } from "@/lib/utils";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

interface MonthPickerProps {
  id?: string;
  value: string; // YYYY-MM
  onChange: (nextYearMonth: string) => void;
  className?: string;
}

export function MonthPicker({
  id,
  value,
  onChange,
  className,
}: MonthPickerProps) {
  const [selectedYear, selectedMonth] = value.split("-").map(Number);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(
    selectedYear || new Date().getFullYear()
  );

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen && selectedYear) {
      setViewYear(selectedYear);
    }
    setOpen(nextOpen);
  }

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-[var(--input-radius)] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-sm font-medium text-[var(--input-fg)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--input-border-focus)]",
            className
          )}
        >
          <CalendarIcon
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <span>{formatMonthLabel(value)}</span>
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          className="z-50 w-64 rounded-[var(--card-radius)] border border-[var(--border-default)] bg-[var(--card-bg)] p-3 text-[var(--text-primary)] shadow-[var(--shadow-elevated)]"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Tahun sebelumnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--btn-radius)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
              {viewYear}
            </span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Tahun berikutnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--btn-radius)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHORT_MONTHS.map((label, idx) => {
              const monthNum = idx + 1;
              const isSelected =
                viewYear === selectedYear && monthNum === selectedMonth;
              const nextVal = `${viewYear}-${String(monthNum).padStart(2, "0")}`;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    onChange(nextVal);
                    setOpen(false);
                  }}
                  className={cn(
                    "min-h-10 rounded-[var(--primitive-radius-sm)] text-sm transition-colors",
                    isSelected
                      ? "bg-[var(--btn-primary-bg)] font-semibold text-[var(--btn-primary-fg)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex justify-end border-t border-[var(--border-default)] pt-2">
            <button
              type="button"
              onClick={() => {
                onChange(getCurrentMonthIso());
                setOpen(false);
              }}
              className="rounded-[var(--primitive-radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-brand)] hover:bg-[var(--bg-subtle)]"
            >
              Bulan ini
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
