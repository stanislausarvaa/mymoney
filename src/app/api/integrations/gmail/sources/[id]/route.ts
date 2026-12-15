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
    const sourceId = Number(id);
    if (!Number.isInteger(sourceId) || sourceId <= 0) {
      return NextResponse.json({ error: "ID sumber tidak valid." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const pool = getPool();

    if (typeof body.is_active === "boolean") {
      await pool.query(
        "UPDATE public.email_sources SET is_active = $1 WHERE id = $2 AND user_id = $3",
        [body.is_active, sourceId, user.id]
      );
    }

    if ("wallet_id" in body) {
      const walletId =
        body.wallet_id !== null && body.wallet_id !== ""
          ? Number(body.wallet_id)
          : null;
      if (walletId) {
        const check = await pool.query(
          "SELECT id FROM public.wallets WHERE id = $1 AND user_id = $2",
          [walletId, user.id]
        );
        if (check.rowCount === 0) {
          return NextResponse.json(
            { error: "Dompet tidak ditemukan." },
            { status: 404 }
          );
        }
      }
      await pool.query(
        "UPDATE public.email_sources SET wallet_id = $1 WHERE id = $2 AND user_id = $3",
        [walletId, sourceId, user.id]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/integrations/gmail/sources/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui sumber deteksi." },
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
    const sourceId = Number(id);
    if (!Number.isInteger(sourceId) || sourceId <= 0) {
      return NextResponse.json({ error: "ID sumber tidak valid." }, { status: 400 });
    }

    const pool = getPool();
    const res = await pool.query(
      "DELETE FROM public.email_sources WHERE id = $1 AND user_id = $2",
      [sourceId, user.id]
    );
    if (res.rowCount === 0) {
      return NextResponse.json(
        { error: "Sumber deteksi tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/integrations/gmail/sources/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal menghapus sumber deteksi." },
      { status: 500 }
    );
  }
}
