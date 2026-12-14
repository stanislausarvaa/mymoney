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
    const txId = Number(id);

    if (!Number.isInteger(txId) || txId <= 0) {
      return NextResponse.json(
        { error: "ID transaksi tidak valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      "DELETE FROM public.transactions WHERE id = $1 AND user_id = $2",
      [txId, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/transactions/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal menghapus transaksi." },
      { status: 500 }
    );
  }
}
