import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";
import type { Category, CategoryType } from "@/lib/types";

const ALLOWED_TYPES = new Set(["income", "expense"]);

export async function queryCategories(userId: number): Promise<Category[]> {
  const pool = getPool();
  const { rows } = await pool.query<{
    id: string;
    name: string;
    type: CategoryType;
    created_at: string;
  }>(
    `SELECT id, name, type, created_at
     FROM public.categories
     WHERE user_id = $1
     ORDER BY type ASC, name ASC`,
    [userId]
  );

  return rows.map((r) => ({
    id: Number(r.id),
    name: r.name,
    type: r.type,
    created_at: r.created_at,
  }));
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }
    const categories = await queryCategories(user.id);
    return NextResponse.json({ categories });
  } catch (error) {
    console.error("GET /api/categories failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat kategori." },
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
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const type = typeof body.type === "string" ? body.type : "";

    if (!name || name.length > 40) {
      return NextResponse.json(
        { error: "Nama kategori wajib diisi (maksimal 40 karakter)." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(type)) {
      return NextResponse.json(
        { error: "Jenis kategori tidak valid." },
        { status: 400 }
      );
    }

    const pool = getPool();
    await pool.query(
      `INSERT INTO public.categories (user_id, name, type)
       VALUES ($1, $2, $3)`,
      [user.id, name, type]
    );

    const categories = await queryCategories(user.id);
    return NextResponse.json({ categories }, { status: 201 });
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Kategori dengan nama dan jenis tersebut sudah ada." },
        { status: 409 }
      );
    }
    console.error("POST /api/categories failed:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan kategori." },
      { status: 500 }
    );
  }
}
