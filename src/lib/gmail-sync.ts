import { getPool } from "@/lib/pg";
import { decryptSecret } from "@/lib/crypto";
import {
  fetchGmailMessageDetail,
  listRecentFinanceMessageIds,
  refreshAccessToken,
} from "@/lib/gmail";
import { parseTransactionEmail } from "@/lib/email-parser";

export interface SyncResult {
  scanned: number;
  recorded: number;
}

export async function syncGmailForUser(userId: number): Promise<SyncResult> {
  const pool = getPool();
  const accountsRes = await pool.query<{
    id: string;
    email: string;
    refresh_token_enc: string;
    default_wallet_id: string | null;
    auto_record: boolean;
  }>(
    `SELECT id, email, refresh_token_enc, default_wallet_id, auto_record
     FROM public.gmail_accounts
     WHERE user_id = $1`,
    [userId]
  );

  if (accountsRes.rows.length === 0) {
    return { scanned: 0, recorded: 0 };
  }

  const [walletsRes, sourcesRes] = await Promise.all([
    pool.query<{ id: string; account_number: string }>(
      "SELECT id, account_number FROM public.wallets WHERE user_id = $1 ORDER BY id ASC",
      [userId]
    ),
    pool.query<{
      label: string;
      sender_pattern: string;
      wallet_id: string | null;
    }>(
      `SELECT label, sender_pattern, wallet_id
       FROM public.email_sources
       WHERE user_id = $1 AND is_active = true`,
      [userId]
    ),
  ]);

  const userWallets = walletsRes.rows.map((w) => ({
    id: Number(w.id),
    digits: (w.account_number ?? "").replace(/\D/g, ""),
  }));
  const fallbackWalletId = userWallets[0]?.id ?? null;

  const activeSources = sourcesRes.rows.map((s) => ({
    label: s.label,
    sender_pattern: s.sender_pattern.toLowerCase(),
    wallet_id: s.wallet_id ? Number(s.wallet_id) : null,
  }));
  const senderPatterns = activeSources.map((s) => s.sender_pattern);

  let scanned = 0;
  let recorded = 0;

  for (const acc of accountsRes.rows) {
    const accountId = Number(acc.id);
    const targetWalletId = acc.default_wallet_id
      ? Number(acc.default_wallet_id)
      : fallbackWalletId;

    const refreshToken = decryptSecret(acc.refresh_token_enc);
    const accessToken = await refreshAccessToken(refreshToken);
    const messageIds = await listRecentFinanceMessageIds(
      accessToken,
      20,
      senderPatterns
    );

    for (const msgId of messageIds) {
      const existing = await pool.query(
        `SELECT id FROM public.email_import_logs
         WHERE gmail_account_id = $1 AND gmail_message_id = $2`,
        [accountId, msgId]
      );
      if ((existing.rowCount ?? 0) > 0) {
        continue;
      }

      scanned += 1;
      const detail = await fetchGmailMessageDetail(accessToken, msgId);
      const parsed = parseTransactionEmail({
        subject: detail.subject,
        sender: detail.sender,
        body: detail.body,
        internalDateMs: detail.internalDateMs,
      });

      const matchedSource = activeSources.find((s) =>
        detail.sender.toLowerCase().includes(s.sender_pattern)
      );
      const resolvedWalletId = matchedSource?.wallet_id ?? targetWalletId;

      if (!parsed || !resolvedWalletId) {
        await pool.query(
          `INSERT INTO public.email_import_logs
            (user_id, gmail_account_id, gmail_message_id, sender, subject, status)
           VALUES ($1, $2, $3, $4, $5, 'ignored')
           ON CONFLICT (gmail_account_id, gmail_message_id) DO NOTHING`,
          [
            userId,
            accountId,
            msgId,
            detail.sender.slice(0, 120),
            detail.subject.slice(0, 160),
          ]
        );
        continue;
      }

      const combinedText = `${detail.subject} ${detail.body}`;
      const emailDigits = combinedText.replace(/\D/g, "");
      const transferTargetWallet =
        parsed.type === "expense"
          ? userWallets.find((w) => {
              if (w.id === resolvedWalletId || w.digits.length < 4) return false;
              if (emailDigits.includes(w.digits)) return true;
              // Match masked bank account numbers like XXXXXXXX8993 or ****8993
              const last4 = w.digits.slice(-4);
              const maskedPattern = new RegExp(`[xX*•]{2,}\\s*${last4}\\b`);
              return maskedPattern.test(combinedText);
            })
          : undefined;

      const finalType = transferTargetWallet ? "transfer" : parsed.type;
      const finalCategory = transferTargetWallet ? "Transfer" : parsed.category;
      const finalToWalletId = transferTargetWallet
        ? transferTargetWallet.id
        : null;

      const txRes = await pool.query<{ id: string }>(
        `INSERT INTO public.transactions
          (user_id, type, amount, category, note, date, wallet_id, to_wallet_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          userId,
          finalType,
          parsed.amount,
          finalCategory,
          parsed.note,
          parsed.date,
          resolvedWalletId,
          finalToWalletId,
        ]
      );
      const txId = Number(txRes.rows[0].id);
      recorded += 1;

      await pool.query(
        `INSERT INTO public.email_import_logs
          (user_id, gmail_account_id, gmail_message_id, sender, subject, parsed_amount, parsed_type, parsed_category, parsed_date, status, transaction_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'recorded', $10)
         ON CONFLICT (gmail_account_id, gmail_message_id) DO NOTHING`,
        [
          userId,
          accountId,
          msgId,
          detail.sender.slice(0, 120),
          detail.subject.slice(0, 160),
          parsed.amount,
          parsed.type,
          parsed.category,
          parsed.date,
          txId,
        ]
      );
    }

    await pool.query(
      "UPDATE public.gmail_accounts SET last_synced_at = now() WHERE id = $1",
      [accountId]
    );
  }

  return { scanned, recorded };
}

export async function syncAllGmailAccounts(): Promise<{
  users: number;
  scanned: number;
  recorded: number;
}> {
  const pool = getPool();
  const { rows } = await pool.query<{ user_id: string }>(
    "SELECT DISTINCT user_id FROM public.gmail_accounts"
  );

  let totalScanned = 0;
  let totalRecorded = 0;

  for (const row of rows) {
    try {
      const res = await syncGmailForUser(Number(row.user_id));
      totalScanned += res.scanned;
      totalRecorded += res.recorded;
    } catch (err) {
      console.error(`Gmail sync failed for user ${row.user_id}:`, err);
    }
  }

  return {
    users: rows.length,
    scanned: totalScanned,
    recorded: totalRecorded,
  };
}
