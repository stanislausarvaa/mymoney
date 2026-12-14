import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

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
    const walletId = Number(id);

    if (!Number.isInteger(walletId) || walletId <= 0) {
      return NextResponse.json(
        { error: "ID dompet tidak valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const usage = await pool.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM public.transactions
       WHERE user_id = $1 AND (wallet_id = $2 OR to_wallet_id = $2)`,
      [user.id, walletId]
    );

    if (Number(usage.rows[0]?.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Dompet ini masih memiliki riwayat transaksi. Hapus transaksinya terlebih dahulu sebelum menghapus dompet.",
        },
        { status: 409 }
      );
    }

    const result = await pool.query(
      "DELETE FROM public.wallets WHERE id = $1 AND user_id = $2",
      [walletId, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/wallets/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal menghapus dompet." },
      { status: 500 }
    );
  }
}
