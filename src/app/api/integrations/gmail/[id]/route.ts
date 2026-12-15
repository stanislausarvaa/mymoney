import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const { id } = await context.params;
    const accountId = Number(id);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const walletId = Number(body.default_wallet_id);
    if (!Number.isInteger(walletId) || walletId <= 0) {
      return NextResponse.json(
        { error: "Dompet default tidak valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const walletCheck = await pool.query(
      "SELECT id FROM public.wallets WHERE id = $1 AND user_id = $2",
      [walletId, user.id]
    );
    if (walletCheck.rowCount === 0) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan." },
        { status: 404 }
      );
    }

    await pool.query(
      "UPDATE public.gmail_accounts SET default_wallet_id = $1 WHERE id = $2 AND user_id = $3",
      [walletId, accountId, user.id]
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/integrations/gmail/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui dompet default Gmail." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const { id } = await context.params;
    const accountId = Number(id);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
    }

    const pool = getPool();
    const res = await pool.query(
      "DELETE FROM public.gmail_accounts WHERE id = $1 AND user_id = $2",
      [accountId, user.id]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Akun Gmail tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/integrations/gmail/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memutuskan akun Gmail." },
      { status: 500 }
    );
  }
}
