import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";
import { queryWalletsWithBalance } from "@/app/api/wallets/route";
import { queryCategories } from "@/app/api/categories/route";
import type {
  CategoryBreakdown,
  LedgerSummary,
  PaginationMeta,
  Transaction,
  TransactionType,
} from "@/lib/types";

const ALLOWED_TYPES = new Set(["income", "expense", "transfer"]);
const ALLOWED_PAGE_SIZES = new Set([10, 20, 50]);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

function getMonthDateBounds(yearMonth: string): { start: string; end: string } {
  const [year, month] = yearMonth.split("-").map(Number);
  const start = `${yearMonth}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const end = `${yearMonth}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? "";
    const type = searchParams.get("type") ?? "";
    const walletIdRaw = searchParams.get("walletId") ?? "";
    const q = (searchParams.get("q") ?? "").trim();
    const rawPage = Number(searchParams.get("page") ?? "1");
    const rawPageSize = Number(searchParams.get("pageSize") ?? "10");
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 10;
    const offset = (page - 1) * pageSize;

    const pool = getPool();
    const conditions: string[] = ["t.user_id = $1"];
    const params: (string | number)[] = [user.id];

    if (month && MONTH_REGEX.test(month)) {
      const { start, end } = getMonthDateBounds(month);
      params.push(start, end);
      conditions.push(
        `t.date >= $${params.length - 1} AND t.date <= $${params.length}`
      );
    }

    if (type && ALLOWED_TYPES.has(type)) {
      params.push(type);
      conditions.push(`t.type = $${params.length}`);
    }

    if (walletIdRaw) {
      const walletId = Number(walletIdRaw);
      if (Number.isInteger(walletId) && walletId > 0) {
        params.push(walletId);
        conditions.push(
          `(t.wallet_id = $${params.length} OR t.to_wallet_id = $${params.length})`
        );
      }
    }

    if (q) {
      params.push(`%${q}%`);
      conditions.push(
        `(t.note ILIKE $${params.length} OR t.category ILIKE $${params.length})`
      );
    }

    const whereClause = `WHERE ${conditions.join(" AND ")}`;

    const summaryMonth =
      month && MONTH_REGEX.test(month)
        ? month
        : new Date().toISOString().slice(0, 7);
    const summaryBounds = getMonthDateBounds(summaryMonth);

    const [countRes, txRes, wallets, categories, monthlyRes, breakdownRes] =
      await Promise.all([
        pool.query<{ total: string }>(
          `
          SELECT COUNT(*)::text AS total
          FROM public.transactions t
          ${whereClause}
          `,
          params
        ),
        pool.query<{
          id: string;
          type: TransactionType;
          amount: string;
          category: string;
          note: string;
          date: string;
          wallet_id: string;
          wallet_name: string;
          to_wallet_id: string | null;
          to_wallet_name: string | null;
          created_at: string;
        }>(
          `
          SELECT
            t.id,
            t.type,
            t.amount,
            t.category,
            t.note,
            to_char(t.date, 'YYYY-MM-DD') AS date,
            t.wallet_id,
            w1.name AS wallet_name,
            t.to_wallet_id,
            w2.name AS to_wallet_name,
            t.created_at
          FROM public.transactions t
          JOIN public.wallets w1 ON w1.id = t.wallet_id
          LEFT JOIN public.wallets w2 ON w2.id = t.to_wallet_id
          ${whereClause}
          ORDER BY t.date DESC, t.id DESC
          LIMIT $${params.length + 1} OFFSET $${params.length + 2}
          `,
          [...params, pageSize, offset]
        ),
        queryWalletsWithBalance(user.id),
        queryCategories(user.id),
        pool.query<{ monthly_income: string; monthly_expense: string }>(
          `
          SELECT
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::text AS monthly_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::text AS monthly_expense
          FROM public.transactions
          WHERE user_id = $1 AND date >= $2 AND date <= $3
          `,
          [user.id, summaryBounds.start, summaryBounds.end]
        ),
        pool.query<{ category: string; total: string }>(
          `
          SELECT category, SUM(amount)::text AS total
          FROM public.transactions
          WHERE user_id = $1 AND type = 'expense' AND date >= $2 AND date <= $3
          GROUP BY category
          ORDER BY SUM(amount) DESC
          `,
          [user.id, summaryBounds.start, summaryBounds.end]
        ),
      ]);

    const transactions: Transaction[] = txRes.rows.map((r) => ({
      id: Number(r.id),
      type: r.type,
      amount: Number(r.amount),
      category: r.category,
      note: r.note,
      date: r.date,
      wallet_id: Number(r.wallet_id),
      wallet_name: r.wallet_name,
      to_wallet_id: r.to_wallet_id ? Number(r.to_wallet_id) : null,
      to_wallet_name: r.to_wallet_name,
      created_at: r.created_at,
    }));

    const monthlyIncome = Number(monthlyRes.rows[0]?.monthly_income ?? 0);
    const monthlyExpense = Number(monthlyRes.rows[0]?.monthly_expense ?? 0);
    const totalBalance = wallets.reduce((sum, w) => sum + w.balance, 0);

    const expenseByCategory: CategoryBreakdown[] = breakdownRes.rows.map(
      (row) => {
        const total = Number(row.total);
        const percentage =
          monthlyExpense > 0 ? Math.round((total / monthlyExpense) * 100) : 0;
        return { category: row.category, total, percentage };
      }
    );

    const summary: LedgerSummary = {
      total_balance: totalBalance,
      monthly_income: monthlyIncome,
      monthly_expense: monthlyExpense,
      monthly_net: monthlyIncome - monthlyExpense,
      expense_by_category: expenseByCategory,
    };

    const total = Number(countRes.rows[0]?.total ?? 0);
    const pagination: PaginationMeta = {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };

    return NextResponse.json({
      transactions,
      wallets,
      categories,
      summary,
      pagination,
    });
  } catch (error) {
    console.error("GET /api/transactions failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat data transaksi." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const type = typeof body.type === "string" ? body.type : "";
    const amount = Number(body.amount);
    const rawCategory =
      typeof body.category === "string" ? body.category.trim() : "";
    const note = typeof body.note === "string" ? body.note.trim() : "";
    const date = typeof body.date === "string" ? body.date.trim() : "";
    const walletId = Number(body.wallet_id);
    const toWalletId =
      body.to_wallet_id !== null &&
      body.to_wallet_id !== undefined &&
      body.to_wallet_id !== ""
        ? Number(body.to_wallet_id)
        : null;

    if (!ALLOWED_TYPES.has(type)) {
      return NextResponse.json(
        { error: "Jenis transaksi tidak valid." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Nominal harus berupa angka bulat lebih dari 0." },
        { status: 400 }
      );
    }

    if (!DATE_REGEX.test(date)) {
      return NextResponse.json(
        { error: "Format tanggal tidak valid (gunakan YYYY-MM-DD)." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(walletId) || walletId <= 0) {
      return NextResponse.json(
        { error: "Dompet sumber wajib dipilih." },
        { status: 400 }
      );
    }

    if (note.length > 160) {
      return NextResponse.json(
        { error: "Catatan maksimal 160 karakter." },
        { status: 400 }
      );
    }

    const category = type === "transfer" ? "Transfer" : rawCategory;
    if (!category || category.length > 40) {
      return NextResponse.json(
        { error: "Kategori wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    if (type === "transfer") {
      if (!toWalletId || !Number.isInteger(toWalletId) || toWalletId <= 0) {
        return NextResponse.json(
          { error: "Dompet tujuan wajib dipilih untuk transfer." },
          { status: 400 }
        );
      }
      if (toWalletId === walletId) {
        return NextResponse.json(
          { error: "Dompet sumber dan dompet tujuan tidak boleh sama." },
          { status: 400 }
        );
      }
    }

    const pool = getPool();

    const walletCheck = await pool.query<{ id: string }>(
      `SELECT id FROM public.wallets WHERE user_id = $1 AND id = ANY($2::bigint[])`,
      [user.id, type === "transfer" && toWalletId ? [walletId, toWalletId] : [walletId]]
    );
    const expectedCount = type === "transfer" ? 2 : 1;
    if (walletCheck.rows.length !== expectedCount) {
      return NextResponse.json(
        { error: "Dompet yang dipilih tidak ditemukan pada akun Anda." },
        { status: 404 }
      );
    }

    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO public.transactions (user_id, type, amount, category, note, date, wallet_id, to_wallet_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        user.id,
        type,
        amount,
        category,
        note,
        date,
        walletId,
        type === "transfer" ? toWalletId : null,
      ]
    );

    return NextResponse.json({ id: Number(rows[0]?.id) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/transactions failed:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi." },
      { status: 500 }
    );
  }
}
