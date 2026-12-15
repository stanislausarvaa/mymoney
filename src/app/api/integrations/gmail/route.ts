import { NextResponse } from "next/server";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const pool = getPool();
    const [accountsRes, logsRes] = await Promise.all([
      pool.query<{
        id: string;
        email: string;
        default_wallet_id: string | null;
        auto_record: boolean;
        last_synced_at: string | null;
        created_at: string;
      }>(
        `SELECT id, email, default_wallet_id, auto_record, last_synced_at, created_at
         FROM public.gmail_accounts
         WHERE user_id = $1
         ORDER BY id ASC`,
        [user.id]
      ),
      pool.query<{
        id: string;
        gmail_message_id: string;
        sender: string;
        subject: string;
        parsed_amount: string | null;
        parsed_type: "income" | "expense" | null;
        parsed_category: string | null;
        parsed_date: string | null;
        status: "recorded" | "pending" | "ignored";
        created_at: string;
      }>(
        `SELECT
          id,
          gmail_message_id,
          sender,
          subject,
          parsed_amount,
          parsed_type,
          parsed_category,
          to_char(parsed_date, 'YYYY-MM-DD') AS parsed_date,
          status,
          created_at
         FROM public.email_import_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [user.id]
      ),
    ]);

    return NextResponse.json({
      accounts: accountsRes.rows.map((a) => ({
        id: Number(a.id),
        email: a.email,
        default_wallet_id: a.default_wallet_id
          ? Number(a.default_wallet_id)
          : null,
        auto_record: a.auto_record,
        last_synced_at: a.last_synced_at,
        created_at: a.created_at,
      })),
      logs: logsRes.rows.map((l) => ({
        id: Number(l.id),
        sender: l.sender,
        subject: l.subject,
        parsed_amount: l.parsed_amount ? Number(l.parsed_amount) : null,
        parsed_type: l.parsed_type,
        parsed_category: l.parsed_category,
        parsed_date: l.parsed_date,
        status: l.status,
        created_at: l.created_at,
      })),
    });
  } catch (error) {
    console.error("GET /api/integrations/gmail failed:", error);
    return NextResponse.json(
      { error: "Gagal memuat integrasi Gmail." },
      { status: 500 }
    );
  }
}
