import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";
import type { Wallet } from "@/lib/types";

const ALLOWED_KINDS = new Set(["cash", "bank", "ewallet"]);

export async function queryWalletsWithBalance(userId: number): Promise<Wallet[]> {
  const pool = getPool();
  const { rows } = await pool.query<{
    id: string;
    name: string;
    kind: Wallet["kind"];
    account_number: string;
    initial_balance: string;
    balance: string;
    created_at: string;
  }>(
    `
    SELECT
      w.id,
      w.name,
      w.kind,
      w.account_number,
      w.initial_balance,
      w.created_at,
      (
        w.initial_balance
        + COALESCE((SELECT SUM(amount) FROM public.transactions WHERE user_id = $1 AND type = 'income' AND wallet_id = w.id), 0)
        - COALESCE((SELECT SUM(amount) FROM public.transactions WHERE user_id = $1 AND type = 'expense' AND wallet_id = w.id), 0)
        - COALESCE((SELECT SUM(amount) FROM public.transactions WHERE user_id = $1 AND type = 'transfer' AND wallet_id = w.id), 0)
        + COALESCE((SELECT SUM(amount) FROM public.transactions WHERE user_id = $1 AND type = 'transfer' AND to_wallet_id = w.id), 0)
      ) AS balance
    FROM public.wallets w
    WHERE w.user_id = $1
    ORDER BY w.id ASC
    `,
    [userId]
  );

  return rows.map((w) => ({
    id: Number(w.id),
    name: w.name,
    kind: w.kind,
    account_number: w.account_number ?? "",
    initial_balance: Number(w.initial_balance),
    balance: Number(w.balance),
    created_at: w.created_at,
  }));
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    const wallets = await queryWalletsWithBalance(user.id);
    return NextResponse.json({ wallets });
  } catch (error) {
    console.error("GET /api/wallets failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar dompet." },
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
    const rawName = typeof body.name === "string" ? body.name.trim() : "";
    const kind = typeof body.kind === "string" ? body.kind : "";
    const accountNumber =
      typeof body.account_number === "string"
        ? body.account_number.trim().slice(0, 40)
        : "";
    const rawBalance = Number(body.initial_balance ?? 0);

    if (!rawName || rawName.length > 40) {
      return NextResponse.json(
        { error: "Nama dompet wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    if (!ALLOWED_KINDS.has(kind)) {
      return NextResponse.json(
        { error: "Jenis dompet tidak valid." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(rawBalance) ||
      !Number.isInteger(rawBalance) ||
      rawBalance < 0
    ) {
      return NextResponse.json(
        { error: "Saldo awal harus berupa angka bulat minimal 0." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO public.wallets (user_id, name, kind, account_number, initial_balance)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [user.id, rawName, kind, accountNumber, rawBalance]
    );

    const wallets = await queryWalletsWithBalance(user.id);
    const created = wallets.find((w) => w.id === Number(rows[0]?.id));

    return NextResponse.json({ wallet: created, wallets }, { status: 201 });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Nama dompet tersebut sudah digunakan." },
        { status: 409 }
      );
    }
    console.error("POST /api/wallets failed:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan dompet." },
      { status: 500 }
    );
  }
}
