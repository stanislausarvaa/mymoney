import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { createSession, hashPin, setSessionCookie } from "@/lib/auth";
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from "@/lib/types";

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const PIN_REGEX = /^\d{4,8}$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!USERNAME_REGEX.test(username)) {
      return NextResponse.json(
        {
          error:
            "Username harus 3 sampai 24 karakter (huruf kecil, angka, atau garis bawah).",
        },
        { status: 400 }
      );
    }

    if (!PIN_REGEX.test(pin)) {
      return NextResponse.json(
        { error: "PIN harus berupa 4 sampai 8 digit angka." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const pinHash = hashPin(pin);

    const client = await pool.connect();
    let userId = 0;
    try {
      await client.query("BEGIN");
      const userRes = await client.query<{ id: string }>(
        `INSERT INTO public.users (username, pin_hash)
         VALUES ($1, $2)
         RETURNING id`,
        [username, pinHash]
      );
      userId = Number(userRes.rows[0].id);

      await client.query(
        `INSERT INTO public.wallets (user_id, name, kind, initial_balance)
         VALUES ($1, 'Dompet Tunai', 'cash', 0), ($1, 'Rekening Utama', 'bank', 0)`,
        [userId]
      );

      for (const name of DEFAULT_INCOME_CATEGORIES) {
        await client.query(
          `INSERT INTO public.categories (user_id, name, type)
           VALUES ($1, $2, 'income')`,
          [userId, name]
        );
      }

      for (const name of DEFAULT_EXPENSE_CATEGORIES) {
        await client.query(
          `INSERT INTO public.categories (user_id, name, type)
           VALUES ($1, $2, 'expense')`,
          [userId, name]
        );
      }

      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }

    const token = await createSession(userId);
    await setSessionCookie(token);

    return NextResponse.json(
      { user: { id: userId, username } },
      { status: 201 }
    );
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Username tersebut sudah terdaftar. Silakan masuk atau pilih username lain." },
        { status: 409 }
      );
    }
    console.error("POST /api/auth/register failed:", error);
    return NextResponse.json(
      { error: "Gagal mendaftarkan akun." },
      { status: 500 }
    );
  }
}
