import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { syncGmailForUser } from "@/lib/gmail-sync";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const result = await syncGmailForUser(user.id);
    return NextResponse.json(result);
  } catch (error) {
    console.error("POST /api/integrations/gmail/sync failed:", error);
    return NextResponse.json(
      { error: "Gagal menyinkronkan email Gmail." },
      { status: 500 }
    );
  }
}
