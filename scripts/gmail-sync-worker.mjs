const INTERVAL_MS =
  Number(process.env.GMAIL_SYNC_INTERVAL_MINUTES || "5") * 60 * 1000;
const TARGET_URL =
  process.env.KASKU_LOCAL_URL || "http://127.0.0.1:4999/api/cron/gmail-sync";
const CRON_SECRET = process.env.CRON_SECRET || "";

async function tick() {
  if (!CRON_SECRET) {
    console.error("[kasku-mail-sync] CRON_SECRET belum diatur.");
    return;
  }
  try {
    const res = await fetch(TARGET_URL, {
      headers: { Authorization: `Bearer ${CRON_SECRET}` },
    });
    const text = await res.text();
    console.log(
      `[kasku-mail-sync] ${new Date().toISOString()} HTTP ${res.status} ${text}`
    );
  } catch (err) {
    console.error(
      `[kasku-mail-sync] ${new Date().toISOString()} gagal:`,
      err instanceof Error ? err.message : err
    );
  }
}

console.log(
  `[kasku-mail-sync] aktif, interval ${Math.round(INTERVAL_MS / 60000)} menit -> ${TARGET_URL}`
);
void tick();
setInterval(() => void tick(), INTERVAL_MS);
