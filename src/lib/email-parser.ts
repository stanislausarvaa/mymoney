export interface ParsedEmailTransaction {
  amount: number;
  type: "income" | "expense";
  category: string;
  note: string;
  date: string; // YYYY-MM-DD
}

const INCOME_KEYWORDS = [
  "uang masuk",
  "dana masuk",
  "transfer masuk",
  "terima dana",
  "menerima transfer",
  "kamu menerima",
  "anda menerima",
  "dana diterima",
  "masuk ke rekening",
  "telah dikreditkan",
  "kredit",
  "credited",
  "cashback",
  "refund",
  "pengembalian dana",
  "gaji",
  "payroll",
  "bunga tabungan",
];

const EXPENSE_KEYWORDS = [
  "pembayaran",
  "virtual account",
  "transaksi berhasil",
  "berhasil dibayar",
  "berhasil dikirim",
  "payment",
  "debit",
  "debited",
  "qris",
  "pembelian",
  "tagihan",
  "notifikasi transfer",
  "permintaan transfer",
  "transfer keluar",
  "transfer berhasil",
  "transfer dana",
  "transfer ke",
  "rekening tujuan",
  "bi-fast",
  "kirim uang",
  "kirim dana",
  "top up",
  "top-up",
  "penarikan",
  "tarik tunai",
  "belanja",
  "order",
  "invoice",
  "bayar",
];

function extractAmount(text: string): number | null {
  // Matches: Rp 45.000, Rp45.000,00, IDR 150,000.00, Rp 1.250.000, Rp 500
  const regex = /(?:Rp\.?\s*|IDR\s*)(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?|\d{3,}(?:[.,]\d{2})?)/gi;
  let match: RegExpExecArray | null;
  const candidates: number[] = [];

  while ((match = regex.exec(text)) !== null) {
    let numStr = match[1];
    // Strip trailing decimal cents (,00 or .00)
    numStr = numStr.replace(/[.,]\d{2}$/, "");
    // Strip thousand separators
    const digits = numStr.replace(/[.,]/g, "");
    const val = Number(digits);
    if (Number.isInteger(val) && val >= 500 && val <= 1_000_000_000) {
      candidates.push(val);
    }
  }

  return candidates.length > 0 ? candidates[0] : null;
}

function inferCategory(textLower: string, type: "income" | "expense"): string {
  if (type === "income") {
    if (textLower.includes("gaji") || textLower.includes("payroll")) return "Gaji";
    if (textLower.includes("invest") || textLower.includes("dividen")) return "Investasi";
    return "Lainnya";
  }

  if (
    /gofood|grabfood|shopeefood|kopi|coffee|resto|cafe|makan|warteg|mcd|kfc|starbucks|indomaret|alfamart/.test(
      textLower
    )
  ) {
    return "Makan & Minum";
  }
  if (/gojek|grab|maxim|pertamina|spbu|bensin|tol|parkir|kai|tiket|traveloka/.test(textLower)) {
    return "Transportasi";
  }
  if (/pln|listrik|pdam|indihome|biznet|telkomsel|xl|indosat|wifi|internet|bpjs|tagihan/.test(textLower)) {
    return "Tagihan & Utilitas";
  }
  if (/tokopedia|shopee|lazada|blibli|supermarket|superindo|hypermart/.test(textLower)) {
    return "Belanja Harian";
  }
  if (/apotek|rumah sakit|klinik|dokter|halodoc|kimia farma/.test(textLower)) {
    return "Kesehatan";
  }
  if (/netflix|spotify|youtube|bioskop|xxi|cgv|steam|playstation/.test(textLower)) {
    return "Hiburan";
  }
  return "Lainnya";
}

export function parseTransactionEmail(input: {
  subject: string;
  sender: string;
  body: string;
  internalDateMs?: number;
}): ParsedEmailTransaction | null {
  const combined = `${input.subject}\n${input.body}`;
  const lower = combined.toLowerCase();

  const hasIncome = INCOME_KEYWORDS.some((kw) => lower.includes(kw));
  const hasExpense = EXPENSE_KEYWORDS.some((kw) => lower.includes(kw));

  if (!hasIncome && !hasExpense) {
    return null;
  }

  const amount = extractAmount(combined);
  if (!amount) {
    return null;
  }

  const type: "income" | "expense" =
    hasIncome && !hasExpense ? "income" : "expense";
  const category = inferCategory(lower, type);

  const dateObj = input.internalDateMs
    ? new Date(input.internalDateMs)
    : new Date();
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  const date = `${y}-${m}-${d}`;

  const cleanSubject = input.subject.replace(/\s+/g, " ").trim().slice(0, 120);
  const note = `[Email] ${cleanSubject || input.sender}`.slice(0, 160);

  return { amount, type, category, note, date };
}
