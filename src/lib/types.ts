export type TransactionType = "income" | "expense" | "transfer";
export type CategoryType = "income" | "expense";

export interface AuthUser {
  id: number;
  username: string;
}

export interface Category {
  id: number;
  name: string;
  type: CategoryType;
  created_at: string;
}

export interface Wallet {
  id: number;
  name: string;
  kind: "cash" | "bank" | "ewallet";
  account_number: string;
  initial_balance: number;
  balance: number;
  created_at: string;
}

export interface Transaction {
  id: number;
  type: TransactionType;
  amount: number;
  category: string;
  note: string;
  date: string;
  wallet_id: number;
  wallet_name: string;
  to_wallet_id: number | null;
  to_wallet_name: string | null;
  created_at: string;
}

export interface CategoryBreakdown {
  category: string;
  total: number;
  percentage: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface LedgerSummary {
  total_balance: number;
  monthly_income: number;
  monthly_expense: number;
  monthly_net: number;
  expense_by_category: CategoryBreakdown[];
}

export const DEFAULT_INCOME_CATEGORIES = [
  "Gaji",
  "Freelance",
  "Bonus",
  "Investasi",
  "Lainnya",
] as const;

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Makan & Minum",
  "Transportasi",
  "Tagihan & Utilitas",
  "Belanja Harian",
  "Kesehatan",
  "Hiburan",
  "Lainnya",
] as const;

export const WALLET_KINDS = [
  { value: "cash", label: "Tunai" },
  { value: "bank", label: "Rekening Bank" },
  { value: "ewallet", label: "E-Wallet" },
] as const;
