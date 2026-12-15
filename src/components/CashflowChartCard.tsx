"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMonthLabel, formatRupiah } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ChartPoint {
  label: string;
  income: number;
  expense: number;
}

interface CashflowChartCardProps {
  month: string;
  refreshKey: number;
}

function formatCompactAxis(value: number): string {
  if (value === 0) return "0";
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}jt`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}rb`;
  }
  return String(value);
}

export function CashflowChartCard({
  month,
  refreshKey,
}: CashflowChartCardProps) {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");
  const [daily, setDaily] = useState<ChartPoint[]>([]);
  const [monthly, setMonthly] = useState<ChartPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/analytics?month=${encodeURIComponent(month)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as {
          daily?: ChartPoint[];
          monthly?: ChartPoint[];
        };
        if (cancelled) return;
        setDaily(data.daily ?? []);
        setMonthly(data.monthly ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, refreshKey]);

  const data = mode === "daily" ? daily : monthly;
  const hasAnyData = data.some((d) => d.income > 0 || d.expense > 0);

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Grafik Arus Kas</CardTitle>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {mode === "daily"
              ? `Pemasukan vs Pengeluaran harian (${formatMonthLabel(month)})`
              : "Tren Pemasukan vs Pengeluaran 6 bulan terakhir"}
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode grafik arus kas"
          className="grid grid-cols-2 gap-1 rounded-[var(--btn-radius)] bg-[var(--bg-subtle)] p-1"
        >
          <button
            type="button"
            aria-pressed={mode === "daily"}
            onClick={() => setMode("daily")}
            className={`min-h-9 rounded-[var(--primitive-radius-sm)] px-3 text-xs font-medium transition-colors ${
              mode === "daily"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Harian
          </button>
          <button
            type="button"
            aria-pressed={mode === "monthly"}
            onClick={() => setMode("monthly")}
            className={`min-h-9 rounded-[var(--primitive-radius-sm)] px-3 text-xs font-medium transition-colors ${
              mode === "monthly"
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            6 Bulan
          </button>
        </div>
      </CardHeader>

      <CardContent>
        <div className="mb-3 flex items-center gap-4 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-income)]" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[var(--color-expense)]" />
            Pengeluaran
          </span>
        </div>

        {loading ? (
          <div
            role="status"
            className="flex h-56 items-center justify-center text-sm text-[var(--text-secondary)]"
          >
            Memuat grafik...
          </div>
        ) : !hasAnyData ? (
          <div className="flex h-56 items-center justify-center text-center text-sm text-[var(--text-secondary)]">
            Belum ada data pemasukan atau pengeluaran untuk ditampilkan di grafik.
          </div>
        ) : (
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 6, right: 4, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border-default)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  interval={mode === "daily" ? 4 : 0}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatCompactAxis}
                  tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                />
                <Tooltip
                  cursor={{ fill: "var(--bg-subtle)", opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: "var(--card-bg)",
                    borderColor: "var(--border-default)",
                    borderRadius: "var(--card-radius)",
                    color: "var(--text-primary)",
                    fontSize: "12px",
                  }}
                  formatter={(value, name) => [
                    formatRupiah(Number(value ?? 0)),
                    name === "income" ? "Pemasukan" : "Pengeluaran",
                  ]}
                  labelFormatter={(label) =>
                    mode === "daily"
                      ? `Tanggal ${label} (${formatMonthLabel(month)})`
                      : `Bulan ${label}`
                  }
                />
                <Bar
                  dataKey="income"
                  fill="var(--color-income)"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="expense"
                  fill="var(--color-expense)"
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
