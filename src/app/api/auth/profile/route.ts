import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser, hashPin, verifyPin } from "@/lib/auth";

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;
const PIN_REGEX = /^\d{4,8}$/;

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const pool = getPool();

    if (action === "username") {
      const nextUsername =
        typeof body.username === "string"
          ? body.username.trim().toLowerCase()
          : "";

      if (!USERNAME_REGEX.test(nextUsername)) {
        return NextResponse.json(
          {
            error:
              "Username harus 3 sampai 24 karakter (huruf kecil, angka, atau garis bawah).",
          },
          { status: 400 }
        );
      }

      if (nextUsername === user.username) {
        return NextResponse.json({ user });
      }

      await pool.query(
        "UPDATE public.users SET username = $1 WHERE id = $2",
        [nextUsername, user.id]
      );

      return NextResponse.json({
        user: { id: user.id, username: nextUsername },
      });
    }

    if (action === "pin") {
      const currentPin =
        typeof body.currentPin === "string" ? body.currentPin.trim() : "";
      const newPin = typeof body.newPin === "string" ? body.newPin.trim() : "";

      if (!currentPin || !newPin) {
        return NextResponse.json(
          { error: "PIN saat ini dan PIN baru wajib diisi." },
          { status: 400 }
        );
      }

      if (!PIN_REGEX.test(newPin)) {
        return NextResponse.json(
          { error: "PIN baru harus berupa 4 sampai 8 digit angka." },
          { status: 400 }
        );
      }

      const { rows } = await pool.query<{ pin_hash: string }>(
        "SELECT pin_hash FROM public.users WHERE id = $1",
        [user.id]
      );

      if (rows.length === 0 || !verifyPin(currentPin, rows[0].pin_hash)) {
        return NextResponse.json(
          { error: "PIN saat ini tidak sesuai." },
          { status: 401 }
        );
      }

      const nextHash = hashPin(newPin);
      await pool.query("UPDATE public.users SET pin_hash = $1 WHERE id = $2", [
        nextHash,
        user.id,
      ]);

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { error: "Aksi profil tidak dikenali." },
      { status: 400 }
    );
  } catch (error) {
    const pgError = error as { code?: string };
    if (pgError?.code === "23505") {
      return NextResponse.json(
        { error: "Username tersebut sudah dipakai akun lain." },
        { status: 409 }
      );
    }
    console.error("PATCH /api/auth/profile failed:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui profil." },
      { status: 500 }
    );
  }
}
