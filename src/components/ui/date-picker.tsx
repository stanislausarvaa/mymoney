"use client";

import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { formatShortDate, getTodayIso } from "@/lib/format";
import { cn } from "@/lib/utils";

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD
  onChange: (nextIso: string) => void;
  className?: string;
}

function parseIso(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split("-").map(Number);
  if (y && m && d) return { year: y, month: m - 1, day: d };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function toIso(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function DatePicker({ id, value, onChange, className }: DatePickerProps) {
  const parsed = parseIso(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const current = parseIso(value);
      setViewYear(current.year);
      setViewMonth(current.month);
    }
    setOpen(nextOpen);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  // Convert Sunday=0..Saturday=6 to Monday=0..Sunday=6
  const leadingBlanks = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayIso = getTodayIso();

  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          className={cn(
            "flex min-h-11 w-full items-center justify-between gap-2 rounded-[var(--input-radius)] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-left text-sm text-[var(--input-fg)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--input-border-focus)]",
            className
          )}
        >
          <span className="truncate">{formatShortDate(value)}</span>
          <CalendarIcon
            className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-50 w-72 rounded-[var(--card-radius)] border border-[var(--border-default)] bg-[var(--card-bg)] p-3 text-[var(--text-primary)] shadow-[var(--shadow-elevated)]"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Bulan sebelumnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--btn-radius)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Bulan berikutnya"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--btn-radius)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-[var(--text-muted)]">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day === null) {
                return <div key={`blank-${idx}`} className="h-9" />;
              }
              const cellIso = toIso(viewYear, viewMonth, day);
              const isSelected = cellIso === value;
              const isToday = cellIso === todayIso;
              return (
                <button
                  key={cellIso}
                  type="button"
                  onClick={() => {
                    onChange(cellIso);
                    setOpen(false);
                  }}
                  className={cn(
                    "tabular-nums inline-flex h-9 w-full items-center justify-center rounded-[var(--primitive-radius-sm)] text-sm transition-colors",
                    isSelected
                      ? "bg-[var(--btn-primary-bg)] font-semibold text-[var(--btn-primary-fg)]"
                      : isToday
                        ? "border border-[var(--color-brand)] font-medium text-[var(--color-brand)] hover:bg-[var(--bg-subtle)]"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex justify-end border-t border-[var(--border-default)] pt-2">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="rounded-[var(--primitive-radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-brand)] hover:bg-[var(--bg-subtle)]"
            >
              Hari ini
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
