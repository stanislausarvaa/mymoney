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
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json(
        { error: "ID kategori tidak valid." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 40) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      "UPDATE public.categories SET name = $1 WHERE id = $2 AND user_id = $3",
      [name, categoryId, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ updated: true });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Kategori dengan nama tersebut sudah ada." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/categories/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui kategori." },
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
    const categoryId = Number(id);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return NextResponse.json(
        { error: "ID kategori tidak valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const result = await pool.query(
      "DELETE FROM public.categories WHERE id = $1 AND user_id = $2",
      [categoryId, user.id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/categories/[id] failed:", error);
    return NextResponse.json(
      { error: "Gagal menghapus kategori." },
      { status: 500 }
    );
  }
}
