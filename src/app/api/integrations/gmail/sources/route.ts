import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const pool = getPool();
    const { rows } = await pool.query<{
      id: string;
      label: string;
      sender_pattern: string;
      wallet_id: string | null;
      is_active: boolean;
      created_at: string;
    }>(
      `SELECT id, label, sender_pattern, wallet_id, is_active, created_at
       FROM public.email_sources
       WHERE user_id = $1
       ORDER BY id ASC`,
      [user.id]
    );

    return NextResponse.json({
      sources: rows.map((r) => ({
        id: Number(r.id),
        label: r.label,
        sender_pattern: r.sender_pattern,
        wallet_id: r.wallet_id ? Number(r.wallet_id) : null,
        is_active: r.is_active,
        created_at: r.created_at,
      })),
    });
  } catch (error) {
    console.error("GET /api/integrations/gmail/sources failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat sumber deteksi email." },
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
    const label = typeof body.label === "string" ? body.label.trim() : "";
    const senderPattern =
      typeof body.sender_pattern === "string"
        ? body.sender_pattern.trim().toLowerCase()
        : "";
    const walletId =
      body.wallet_id !== null &&
      body.wallet_id !== undefined &&
      body.wallet_id !== ""
        ? Number(body.wallet_id)
        : null;

    if (!label || label.length > 40) {
      return NextResponse.json(
        { error: "Nama sumber wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    if (!senderPattern || senderPattern.length > 100 || /\s/.test(senderPattern)) {
      return NextResponse.json(
        { error: "Domain atau email pengirim tidak valid (tanpa spasi)." },
        { status: 400 }
      );
    }

    const pool = getPool();
    if (walletId) {
      const check = await pool.query(
        "SELECT id FROM public.wallets WHERE id = $1 AND user_id = $2",
        [walletId, user.id]
      );
      if (check.rowCount === 0) {
        return NextResponse.json(
          { error: "Dompet tujuan tidak ditemukan." },
          { status: 404 }
        );
      }
    }

    await pool.query(
      `INSERT INTO public.email_sources (user_id, label, sender_pattern, wallet_id, is_active)
       VALUES ($1, $2, $3, $4, true)`,
      [user.id, label, senderPattern, walletId]
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Sumber pengirim email tersebut sudah terdaftar." },
        { status: 409 }
      );
    }
    console.error("POST /api/integrations/gmail/sources failed:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan sumber deteksi." },
      { status: 500 }
    );
  }
}
