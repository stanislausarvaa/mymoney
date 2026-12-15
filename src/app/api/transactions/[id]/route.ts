import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

const ALLOWED_TYPES = new Set(["income", "expense", "transfer"]);
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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
    const txId = Number(id);
    if (!Number.isInteger(txId) || txId <= 0) {
      return NextResponse.json(
        { error: "ID transaksi tidak valid." },
        { status: 400 }
      );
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
        { error: "Format tanggal tidak valid." },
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
          { error: "Dompet sumber dan tujuan tidak boleh sama." },
          { status: 400 }
        );
      }
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE public.transactions
       SET type = $1, amount = $2, category = $3, note = $4, date = $5, wallet_id = $6, to_wallet_id = $7
       WHERE id = $8 AND user_id = $9`,
      [
        type,
        amount,
        category,
        note,
        date,
        walletId,
        type === "transfer" ? toWalletId : null,
        txId,
        user.id,
      ]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error("PATCH /api/transactions/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui transaksi." },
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
