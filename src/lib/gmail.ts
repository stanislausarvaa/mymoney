const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_API_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET ?? "";
  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_CLIENT_ID atau GOOGLE_CLIENT_SECRET belum diatur di .env.local."
    );
  }
  return { clientId, clientSecret };
}

export function buildGmailAuthUrl(redirectUri: string, state: string): string {
  const { clientId } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<{ access_token: string; refresh_token?: string }> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Gagal menukar kode OAuth Google."
    );
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Gagal memperbarui token Gmail."
    );
  }
  return data.access_token;
}

export async function fetchGmailProfileEmail(
  accessToken: string
): Promise<string> {
  const res = await fetch(`${GMAIL_API_BASE}/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as { emailAddress?: string };
  if (!res.ok || !data.emailAddress) {
    throw new Error("Gagal membaca alamat email Gmail.");
  }
  return data.emailAddress;
}

export async function listRecentFinanceMessageIds(
  accessToken: string,
  maxResults = 20,
  senderPatterns: string[] = []
): Promise<string[]> {
  const fromFilter =
    senderPatterns.length > 0
      ? `from:(${senderPatterns.join(" OR ")})`
      : '("Rp" OR "IDR" OR transaksi OR pembayaran OR transfer OR QRIS OR debit OR kredit)';
  const q = `newer_than:14d ${fromFilter}`;
  const params = new URLSearchParams({
    q,
    maxResults: String(maxResults),
  });
  const res = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as { messages?: { id: string }[] };
  if (!res.ok) {
    throw new Error("Gagal mengambil daftar email dari Gmail.");
  }
  return (data.messages ?? []).map((m) => m.id);
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function decodeBase64Url(data: string): string {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTextFromPayload(payload?: GmailPart): string {
  if (!payload) return "";
  if (payload.body?.data && payload.mimeType === "text/plain") {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts && payload.parts.length > 0) {
    const plain = payload.parts.find((p) => p.mimeType === "text/plain");
    if (plain?.body?.data) return decodeBase64Url(plain.body.data);
    const htmlPart = payload.parts.find((p) => p.mimeType === "text/html");
    if (htmlPart?.body?.data) {
      return htmlToPlainText(decodeBase64Url(htmlPart.body.data));
    }
    for (const part of payload.parts) {
      const nested = extractTextFromPayload(part);
      if (nested) return nested;
    }
  }
  if (payload.body?.data) {
    return htmlToPlainText(decodeBase64Url(payload.body.data));
  }
  return "";
}

export async function fetchGmailMessageDetail(
  accessToken: string,
  messageId: string
): Promise<{
  id: string;
  subject: string;
  sender: string;
  body: string;
  internalDateMs: number;
}> {
  const res = await fetch(`${GMAIL_API_BASE}/messages/${messageId}?format=full`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = (await res.json()) as {
    id: string;
    internalDate?: string;
    snippet?: string;
    payload?: GmailPart & { headers?: { name: string; value: string }[] };
  };
  if (!res.ok) {
    throw new Error(`Gagal membaca detail email ${messageId}.`);
  }

  const headers = data.payload?.headers ?? [];
  const subject =
    headers.find((h) => h.name.toLowerCase() === "subject")?.value ?? "";
  const sender =
    headers.find((h) => h.name.toLowerCase() === "from")?.value ?? "";
  const body = extractTextFromPayload(data.payload) || data.snippet || "";

  return {
    id: data.id,
    subject,
    sender,
    body,
    internalDateMs: data.internalDate ? Number(data.internalDate) : Date.now(),
  };
}
