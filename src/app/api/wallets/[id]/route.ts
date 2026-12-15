import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

const ALLOWED_KINDS = new Set(["cash", "bank", "ewallet"]);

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
    const walletId = Number(id);
    if (!Number.isInteger(walletId) || walletId <= 0) {
      return NextResponse.json(
        { error: "ID dompet tidak valid." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const kind = typeof body.kind === "string" ? body.kind : "";
    const accountNumber =
      typeof body.account_number === "string"
        ? body.account_number.trim().slice(0, 40)
        : "";
    const initialBalance = Number(body.initial_balance ?? 0);

    if (!name || name.length > 40) {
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
      !Number.isFinite(initialBalance) ||
      !Number.isInteger(initialBalance) ||
      initialBalance < 0
    ) {
      return NextResponse.json(
        { error: "Saldo awal harus berupa angka bulat minimal 0." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      `UPDATE public.wallets
       SET name = $1, kind = $2, account_number = $3, initial_balance = $4
       WHERE id = $5 AND user_id = $6`,
      [name, kind, accountNumber, initialBalance, walletId, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Nama dompet tersebut sudah digunakan." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/wallets/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui dompet." },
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
