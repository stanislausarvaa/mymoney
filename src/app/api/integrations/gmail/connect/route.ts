import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser } from "@/lib/auth";
import { buildGmailAuthUrl } from "@/lib/gmail";

const STATE_COOKIE = "kasku_gmail_oauth_state";

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    const origin = new URL(request.url).origin;
    const redirectUri = `${origin}/api/integrations/gmail/callback`;
    const state = crypto.randomBytes(24).toString("hex");

    const cookieStore = await cookies();
    cookieStore.set(STATE_COOKIE, state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });

    const authUrl = buildGmailAuthUrl(redirectUri, state);
    return NextResponse.redirect(authUrl);
  } catch (error) {
    console.error("GET /api/integrations/gmail/connect failed:", error);
    return NextResponse.redirect(
      new URL("/?gmail_error=config", request.url)
    );
  }
}
