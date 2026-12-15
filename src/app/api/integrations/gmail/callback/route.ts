import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getPool } from "@/lib/pg";
import { getSessionUser } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { exchangeCodeForTokens, fetchGmailProfileEmail } from "@/lib/gmail";

const STATE_COOKIE = "kasku_gmail_oauth_state";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError || !code || !state) {
    return NextResponse.redirect(`${origin}/?gmail_error=cancelled`);
  }

  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.redirect(`${origin}/`);
    }

    const cookieStore = await cookies();
    const expectedState = cookieStore.get(STATE_COOKIE)?.value;
    cookieStore.delete(STATE_COOKIE);

    if (!expectedState || expectedState !== state) {
      return NextResponse.redirect(`${origin}/?gmail_error=state`);
    }

    const redirectUri = `${origin}/api/integrations/gmail/callback`;
    const tokens = await exchangeCodeForTokens(code, redirectUri);

    if (!tokens.refresh_token) {
      return NextResponse.redirect(`${origin}/?gmail_error=no_refresh_token`);
    }

    const email = await fetchGmailProfileEmail(tokens.access_token);
    const refreshEnc = encryptSecret(tokens.refresh_token);

    const pool = getPool();
    const firstWalletRes = await pool.query<{ id: string }>(
      "SELECT id FROM public.wallets WHERE user_id = $1 ORDER BY id ASC LIMIT 1",
      [user.id]
    );
    const defaultWalletId = firstWalletRes.rows[0]
      ? Number(firstWalletRes.rows[0].id)
      : null;

    await pool.query(
      `INSERT INTO public.gmail_accounts (user_id, email, refresh_token_enc, default_wallet_id, auto_record)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (user_id, email)
       DO UPDATE SET refresh_token_enc = EXCLUDED.refresh_token_enc`,
      [user.id, email, refreshEnc, defaultWalletId]
    );

    return NextResponse.redirect(`${origin}/?gmail_connected=1`);
  } catch (error) {
    console.error("GET /api/integrations/gmail/callback failed:", error);
    return NextResponse.redirect(`${origin}/?gmail_error=exchange_failed`);
  }
}
