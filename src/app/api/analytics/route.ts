import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

const MONTH_REGEX = /^\d{4}-\d{2}$/;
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

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawMonth = searchParams.get("month") ?? "";
    const activeMonth = MONTH_REGEX.test(rawMonth)
      ? rawMonth
      : new Date().toISOString().slice(0, 7);

    const [year, monthNum] = activeMonth.split("-").map(Number);
    const daysInMonth = new Date(year, monthNum, 0).getDate();
    const monthStart = `${activeMonth}-01`;
    const monthEnd = `${activeMonth}-${String(daysInMonth).padStart(2, "0")}`;

    // Build last 6 months ending at activeMonth
    const monthKeys: { key: string; label: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(year, monthNum - 1 - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      monthKeys.push({
        key: `${y}-${String(m).padStart(2, "0")}`,
        label: `${SHORT_MONTHS[m - 1]} ${String(y).slice(-2)}`,
      });
    }
    const sixMonthStart = `${monthKeys[0].key}-01`;

    const pool = getPool();
    const [dailyRes, monthlyRes] = await Promise.all([
      pool.query<{
        day_str: string;
        income: string;
        expense: string;
      }>(
        `
        SELECT
          to_char(date, 'DD') AS day_str,
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::text AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::text AS expense
        FROM public.transactions
        WHERE user_id = $1 AND date >= $2 AND date <= $3 AND type IN ('income', 'expense')
        GROUP BY to_char(date, 'DD')
        ORDER BY day_str ASC
        `,
        [user.id, monthStart, monthEnd]
      ),
      pool.query<{
        ym: string;
        income: string;
        expense: string;
      }>(
        `
        SELECT
          to_char(date, 'YYYY-MM') AS ym,
          COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::text AS income,
          COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::text AS expense
        FROM public.transactions
        WHERE user_id = $1 AND date >= $2 AND date <= $3 AND type IN ('income', 'expense')
        GROUP BY to_char(date, 'YYYY-MM')
        ORDER BY ym ASC
        `,
        [user.id, sixMonthStart, monthEnd]
      ),
    ]);

    const dailyMap = new Map<string, { income: number; expense: number }>();
    for (const r of dailyRes.rows) {
      dailyMap.set(r.day_str, {
        income: Number(r.income),
        expense: Number(r.expense),
      });
    }

    const daily = Array.from({ length: daysInMonth }, (_, idx) => {
      const dayStr = String(idx + 1).padStart(2, "0");
      const entry = dailyMap.get(dayStr);
      return {
        label: String(idx + 1),
        income: entry?.income ?? 0,
        expense: entry?.expense ?? 0,
      };
    });

    const monthlyMap = new Map<string, { income: number; expense: number }>();
    for (const r of monthlyRes.rows) {
      monthlyMap.set(r.ym, {
        income: Number(r.income),
        expense: Number(r.expense),
      });
    }

    const monthly = monthKeys.map((mk) => {
      const entry = monthlyMap.get(mk.key);
      return {
        label: mk.label,
        income: entry?.income ?? 0,
        expense: entry?.expense ?? 0,
      };
    });

    return NextResponse.json({ daily, monthly });
  } catch (error) {
    console.error("GET /api/analytics failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat data grafik." },
      { status: 500 }
    );
  }
}
