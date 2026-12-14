import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { createSession, setSessionCookie, verifyPin } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!username || !pin) {
      return NextResponse.json(
        { error: "Username dan PIN wajib diisi." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const { rows } = await pool.query<{
      id: string;
      username: string;
      pin_hash: string;
    }>(
      "SELECT id, username, pin_hash FROM public.users WHERE username = $1",
      [username]
    );

    if (rows.length === 0 || !verifyPin(pin, rows[0].pin_hash)) {
      return NextResponse.json(
        { error: "Username atau PIN salah." },
        { status: 401 }
      );
    }

    const userId = Number(rows[0].id);
    const token = await createSession(userId);
    await setSessionCookie(token);

    return NextResponse.json({
      user: { id: userId, username: rows[0].username },
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);
    return NextResponse.json(
      { error: "Gagal memproses login." },
      { status: 500 }
    );
  }
}
