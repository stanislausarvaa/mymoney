import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { syncAllGmailAccounts } from "@/lib/gmail-sync";

export async function GET(request: Request) {
  try {
    const expected = process.env.CRON_SECRET ?? "";
    const authHeader = request.headers.get("authorization") ?? "";
    const provided = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : "";

    if (
      !expected ||
      !provided ||
      expected.length !== provided.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const summary = await syncAllGmailAccounts();
    return NextResponse.json({ ok: true, ...summary });
  } catch (error) {
    console.error("GET /api/cron/gmail-sync failed:", error);
    return NextResponse.json(
      { error: "Cron Gmail sync gagal." },
      { status: 500 }
    );
  }
}
