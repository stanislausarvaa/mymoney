"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  BookOpen,
  Tags,
  Wallet as WalletIcon,
  User as UserIcon,
  LogOut,
} from "lucide-react";
import {
  WALLET_KINDS,
  type AuthUser,
  type Category,
  type CategoryType,
  type LedgerSummary,
  type PaginationMeta,
  type Transaction,
  type TransactionType,
  type Wallet,
} from "@/lib/types";
import {
  formatMonthLabel,
  formatRupiah,
  formatShortDate,
  getCurrentMonthIso,
  getTodayIso,
} from "@/lib/format";
import {
  IconExpense,
  IconIncome,
  IconPlus,
  IconTransfer,
  IconTrash,
} from "./Icons";
import { ThemeToggle } from "./ThemeToggle";
import { WalletModal } from "./WalletModal";
import { AuthView } from "./AuthView";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { MonthPicker } from "@/components/ui/month-picker";
import { CurrencyInput } from "@/components/ui/currency-input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CountUp } from "@/components/reactbits/CountUp";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";

type ActiveTab = "dashboard" | "ledger" | "categories" | "wallets" | "profile";

const KIND_LABELS: Record<Wallet["kind"], string> = {
  cash: WALLET_KINDS[0].label,
  bank: WALLET_KINDS[1].label,
  ewallet: WALLET_KINDS[2].label,
};

interface LedgerAppProps {
  initialUser: AuthUser | null;
}

export function LedgerApp({ initialUser }: LedgerAppProps) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");

  const [month, setMonth] = useState<string>(getCurrentMonthIso);
  const [filterType, setFilterType] = useState<string>("");
  const [filterWalletId, setFilterWalletId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
  });
  const [summary, setSummary] = useState<LedgerSummary>({
    total_balance: 0,
    monthly_income: 0,
    monthly_expense: 0,
    monthly_net: 0,
    expense_by_category: [],
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>("");

  // Quick-entry transaction form
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState<string>("");
  const [date, setDate] = useState<string>(getTodayIso);
  const [walletId, setWalletId] = useState<string>("");
  const [toWalletId, setToWalletId] = useState<string>("");
  const [category, setCategory] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>("");
  const [formNotice, setFormNotice] = useState<string>("");

  // Category form
  const [newCatName, setNewCatName] = useState<string>("");
  const [newCatType, setNewCatType] = useState<CategoryType>("expense");
  const [catSubmitting, setCatSubmitting] = useState<boolean>(false);
  const [catError, setCatError] = useState<string>("");
  const [catNotice, setCatNotice] = useState<string>("");

  // Wallet modal
  const [walletModalOpen, setWalletModalOpen] = useState<boolean>(false);
  const [walletActionError, setWalletActionError] = useState<string>("");

  // Confirm delete dialog
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "transaction" | "category" | "wallet";
    id: number;
    title: string;
    description: string;
  } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);

  // Profile forms
  const [profileUsername, setProfileUsername] = useState<string>(
    initialUser?.username ?? ""
  );
  const [usernameSubmitting, setUsernameSubmitting] = useState<boolean>(false);
  const [usernameError, setUsernameError] = useState<string>("");
  const [usernameNotice, setUsernameNotice] = useState<string>("");

  const [currentPin, setCurrentPin] = useState<string>("");
  const [newPin, setNewPin] = useState<string>("");
  const [confirmPin, setConfirmPin] = useState<string>("");
  const [pinSubmitting, setPinSubmitting] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string>("");
  const [pinNotice, setPinNotice] = useState<string>("");

  const applyLedgerData = useCallback(
    (data: {
      transactions?: Transaction[];
      wallets?: Wallet[];
      categories?: Category[];
      summary?: LedgerSummary;
      pagination?: PaginationMeta;
    }) => {
      const nextWallets = data.wallets ?? [];
      const nextCategories = data.categories ?? [];
      setWallets(nextWallets);
      setCategories(nextCategories);
      setTransactions(data.transactions ?? []);
      if (data.summary) setSummary(data.summary);
      if (data.pagination) setPagination(data.pagination);

      setWalletId((prev) => {
        if (prev && nextWallets.some((w) => String(w.id) === prev)) return prev;
        return nextWallets[0] ? String(nextWallets[0].id) : "";
      });
      setToWalletId((prev) => {
        if (prev && nextWallets.some((w) => String(w.id) === prev)) return prev;
        return nextWallets[1]
          ? String(nextWallets[1].id)
          : nextWallets[0]
            ? String(nextWallets[0].id)
            : "";
      });
      setCategory((prev) => {
        if (prev) return prev;
        const firstExpense = nextCategories.find((c) => c.type === "expense");
        return firstExpense?.name ?? "";
      });
    },
    []
  );

  const fetchLedger = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams();
      if (month) params.set("month", month);
      if (filterType) params.set("type", filterType);
      if (filterWalletId) params.set("walletId", filterWalletId);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));

      const res = await fetch(`/api/transactions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        setUser(null);
        return;
      }
      const data = (await res.json()) as {
        transactions?: Transaction[];
        wallets?: Wallet[];
        categories?: Category[];
        summary?: LedgerSummary;
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error ?? "Gagal memuat buku kas.");
        return;
      }
      applyLedgerData(data);
    } catch {
      setLoadError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [user, month, filterType, filterWalletId, searchQuery, page, pageSize, applyLedgerData]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (month) params.set("month", month);
    if (filterType) params.set("type", filterType);
    if (filterWalletId) params.set("walletId", filterWalletId);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

    fetch(`/api/transactions?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          setUser(null);
          setLoading(false);
          return;
        }
        const data = (await res.json()) as {
          transactions?: Transaction[];
          wallets?: Wallet[];
          categories?: Category[];
          summary?: LedgerSummary;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setLoadError(data.error ?? "Gagal memuat buku kas.");
          setLoading(false);
          return;
        }
        applyLedgerData(data);
        setLoadError("");
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError("Tidak dapat terhubung ke server.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, month, filterType, filterWalletId, searchQuery, page, pageSize, applyLedgerData]);

  if (!user) {
    return (
      <AuthView
        onAuthenticated={(u) => {
          setUser(u);
          setProfileUsername(u.username);
        }}
      />
    );
  }

  const incomeCategories = categories.filter((c) => c.type === "income");
  const expenseCategories = categories.filter((c) => c.type === "expense");
  const activeCategories =
    txType === "income" ? incomeCategories : expenseCategories;

  function handleSwitchType(nextType: TransactionType) {
    setTxType(nextType);
    setFormError("");
    setFormNotice("");
    if (nextType === "income") {
      setCategory(incomeCategories[0]?.name ?? "");
    } else if (nextType === "expense") {
      setCategory(expenseCategories[0]?.name ?? "");
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  }

  async function handleSubmitTransaction(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFormNotice("");

    const numericAmount = Number(amount.replace(/[^\d]/g, ""));
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      setFormError("Masukkan nominal lebih dari 0.");
      return;
    }

    if (!walletId) {
      setFormError("Pilih dompet terlebih dahulu.");
      return;
    }

    if (txType === "transfer" && (!toWalletId || toWalletId === walletId)) {
      setFormError("Pilih dompet tujuan yang berbeda dari dompet sumber.");
      return;
    }

    const selectedCategory =
      txType === "transfer"
        ? "Transfer"
        : category || activeCategories[0]?.name || "";
    if (!selectedCategory) {
      setFormError("Tambahkan kategori terlebih dahulu di tab Kategori.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: txType,
          amount: numericAmount,
          category: selectedCategory,
          note: note.trim(),
          date,
          wallet_id: Number(walletId),
          to_wallet_id: txType === "transfer" ? Number(toWalletId) : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormError(data.error ?? "Gagal menyimpan transaksi.");
        return;
      }

      setAmount("");
      setNote("");
      setFormNotice("Transaksi berhasil dicatat.");
      const txMonth = date.slice(0, 7);
      if (txMonth !== month) {
        setMonth(txMonth);
      } else {
        await fetchLedger();
      }
    } catch {
      setFormError("Terjadi gangguan jaringan saat menyimpan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTransaction(id: number) {
    setLoadError("");
    try {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setLoadError(data.error ?? "Gagal menghapus transaksi.");
        return;
      }
      await fetchLedger();
    } catch {
      setLoadError("Gagal menghapus transaksi.");
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    setCatError("");
    setCatNotice("");
    if (!newCatName.trim()) {
      setCatError("Nama kategori wajib diisi.");
      return;
    }
    setCatSubmitting(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          type: newCatType,
        }),
      });
      const data = (await res.json()) as {
        categories?: Category[];
        error?: string;
      };
      if (!res.ok) {
        setCatError(data.error ?? "Gagal menambahkan kategori.");
        return;
      }
      if (data.categories) setCategories(data.categories);
      setNewCatName("");
      setCatNotice("Kategori berhasil ditambahkan.");
    } catch {
      setCatError("Terjadi gangguan jaringan.");
    } finally {
      setCatSubmitting(false);
    }
  }

  async function handleDeleteCategory(id: number) {
    setCatError("");
    setCatNotice("");
    try {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCatError(data.error ?? "Gagal menghapus kategori.");
        return;
      }
      await fetchLedger();
    } catch {
      setCatError("Gagal menghapus kategori.");
    }
  }

  async function handleDeleteWallet(id: number) {
    setWalletActionError("");
    try {
      const res = await fetch(`/api/wallets/${id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setWalletActionError(data.error ?? "Gagal menghapus dompet.");
        return;
      }
      await fetchLedger();
    } catch {
      setWalletActionError("Gagal menghapus dompet.");
    }
  }

  async function handleUpdateUsername(e: React.FormEvent) {
    e.preventDefault();
    setUsernameError("");
    setUsernameNotice("");
    setUsernameSubmitting(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "username",
          username: profileUsername.trim().toLowerCase(),
        }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        setUsernameError(data.error ?? "Gagal mengubah username.");
        return;
      }
      setUser(data.user);
      setProfileUsername(data.user.username);
      setUsernameNotice("Username berhasil diperbarui.");
    } catch {
      setUsernameError("Terjadi gangguan jaringan.");
    } finally {
      setUsernameSubmitting(false);
    }
  }

  async function handleUpdatePin(e: React.FormEvent) {
    e.preventDefault();
    setPinError("");
    setPinNotice("");
    if (newPin !== confirmPin) {
      setPinError("Konfirmasi PIN baru tidak cocok.");
      return;
    }
    setPinSubmitting(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pin",
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPinError(data.error ?? "Gagal mengubah PIN.");
        return;
      }
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setPinNotice("PIN berhasil diperbarui.");
    } catch {
      setPinError("Terjadi gangguan jaringan.");
    } finally {
      setPinSubmitting(false);
    }
  }

  async function executeDeleteTarget() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      if (deleteTarget.kind === "transaction") {
        await handleDeleteTransaction(deleteTarget.id);
      } else if (deleteTarget.kind === "category") {
        await handleDeleteCategory(deleteTarget.id);
      } else if (deleteTarget.kind === "wallet") {
        await handleDeleteWallet(deleteTarget.id);
      }
      setDeleteTarget(null);
    } finally {
      setDeleteLoading(false);
    }
  }

  const savingsRate =
    summary.monthly_income > 0
      ? Math.round((summary.monthly_net / summary.monthly_income) * 100)
      : null;

  const quickEntryCard = (
    <Card>
      <CardHeader>
        <CardTitle>Catat Transaksi</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          role="group"
          aria-label="Pilih jenis transaksi"
          className="grid grid-cols-3 gap-1.5 rounded-[var(--btn-radius)] bg-[var(--bg-subtle)] p-1"
        >
          {(
            [
              { id: "expense", label: "Pengeluaran" },
              { id: "income", label: "Pemasukan" },
              { id: "transfer", label: "Transfer" },
            ] as const
          ).map((item) => {
            const active = txType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSwitchType(item.id)}
                className={`min-h-11 rounded-[var(--primitive-radius-sm)] px-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmitTransaction} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Nominal (Rp)
            </label>
            <div className="mt-1.5">
              <CurrencyInput
                id="tx-amount"
                required
                value={amount}
                onChange={setAmount}
                placeholder="Contoh: 400.000 atau 50rb"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Tanggal
              </label>
              <DatePicker
                id="tx-date"
                value={date}
                onChange={setDate}
                className="mt-1.5"
              />
            </div>

            <div>
              <label
                htmlFor="tx-wallet"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                {txType === "transfer" ? "Dari Dompet" : "Dompet"}
              </label>
              <Select value={walletId} onValueChange={setWalletId}>
                <SelectTrigger id="tx-wallet" className="mt-1.5">
                  <SelectValue placeholder="Pilih dompet" />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={String(w.id)}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {txType === "transfer" ? (
            <div>
              <label
                htmlFor="tx-to-wallet"
                className="block text-sm font-medium text-[var(--text-primary)]"
              >
                Ke Dompet
              </label>
              <Select value={toWalletId} onValueChange={setToWalletId}>
                <SelectTrigger id="tx-to-wallet" className="mt-1.5">
                  <SelectValue placeholder="Pilih dompet tujuan" />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={String(w.id)}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tx-category"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Kategori
                </label>
                <button
                  type="button"
                  onClick={() => setActiveTab("categories")}
                  className="text-xs font-medium text-[var(--color-brand)] hover:underline"
                >
                  Atur kategori
                </button>
              </div>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="tx-category" className="mt-1.5">
                  <SelectValue placeholder="Pilih kategori" />
                </SelectTrigger>
                <SelectContent>
                  {activeCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.name}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <label
              htmlFor="tx-note"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Catatan (opsional)
            </label>
            <Input
              id="tx-note"
              type="text"
              maxLength={160}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Makan siang, top up saldo"
              className="mt-1.5"
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
            >
              {formError}
            </p>
          )}

          {formNotice && (
            <p
              role="status"
              className="rounded-[var(--input-radius)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]"
            >
              {formNotice}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting || wallets.length === 0}
            className="w-full"
          >
            {submitting ? "Menyimpan..." : "Simpan Catatan"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-baseline gap-3">
            <h1 className="font-serif text-2xl font-medium tracking-tight text-[var(--text-primary)]">
              KasKu
            </h1>
            <button
              type="button"
              onClick={() => setActiveTab("profile")}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
            >
              @{user.username}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div>
              <label htmlFor="month-filter" className="sr-only">
                Pilih bulan buku kas
              </label>
              <MonthPicker
                id="month-filter"
                value={month}
                onChange={(val) => {
                  setMonth(val);
                  setPage(1);
                }}
              />
            </div>
            <ThemeToggle />
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleLogout()}
              aria-label="Keluar dari akun"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6"
        >
          {(
            [
              { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
              { id: "ledger", label: "Buku Kas", icon: BookOpen },
              { id: "categories", label: "Kategori", icon: Tags },
              { id: "wallets", label: "Dompet", icon: WalletIcon },
              { id: "profile", label: "Profil", icon: UserIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--btn-radius)] px-3.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            <SpotlightCard className="p-6">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Total Saldo Seluruh Dompet
              </p>
              <p className="tabular-nums mt-2 font-serif text-4xl font-medium tracking-tight text-[var(--text-primary)] sm:text-5xl">
                <CountUp to={summary.total_balance} format={formatRupiah} />
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[var(--border-default)] pt-5 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Pemasukan ({formatMonthLabel(month)})
                  </p>
                  <p className="tabular-nums mt-1 text-lg font-semibold text-[var(--color-income)]">
                    {formatRupiah(summary.monthly_income)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Pengeluaran ({formatMonthLabel(month)})
                  </p>
                  <p className="tabular-nums mt-1 text-lg font-semibold text-[var(--color-expense)]">
                    {formatRupiah(summary.monthly_expense)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Selisih Bulan Ini
                  </p>
                  <p className="tabular-nums mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {summary.monthly_net > 0 ? "+" : ""}
                    {formatRupiah(summary.monthly_net)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Rasio Tabungan
                  </p>
                  <p className="tabular-nums mt-1 text-lg font-semibold text-[var(--text-primary)]">
                    {savingsRate === null ? "Belum ada pemasukan" : `${savingsRate}%`}
                  </p>
                </div>
              </div>
            </SpotlightCard>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Pengeluaran per Kategori ({formatMonthLabel(month)})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {loading ? (
                      <p role="status" className="py-6 text-sm text-[var(--text-secondary)]">
                        Memuat ringkasan...
                      </p>
                    ) : summary.expense_by_category.length === 0 ? (
                      <p className="py-6 text-sm text-[var(--text-secondary)]">
                        Belum ada pengeluaran tercatat di bulan ini.
                      </p>
                    ) : (
                      <ul className="space-y-4">
                        {summary.expense_by_category.map((item) => (
                          <li key={item.category} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium text-[var(--text-primary)]">
                                {item.category}
                              </span>
                              <span className="tabular-nums text-[var(--text-secondary)]">
                                {formatRupiah(item.total)} ({item.percentage}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-[var(--primitive-radius-sm)] bg-[var(--bg-subtle)]">
                              <div
                                className="h-full rounded-[var(--primitive-radius-sm)] bg-[var(--color-expense)]"
                                style={{ width: `${Math.max(item.percentage, 2)}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle>Transaksi Terakhir</CardTitle>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveTab("ledger")}
                    >
                      Lihat semua
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {transactions.length === 0 ? (
                      <p className="py-4 text-sm text-[var(--text-secondary)]">
                        Belum ada transaksi di {formatMonthLabel(month)}.
                      </p>
                    ) : (
                      <ul className="divide-y divide-[var(--ledger-divider)]">
                        {transactions.slice(0, 5).map((tx) => {
                          const isIncome = tx.type === "income";
                          const isExpense = tx.type === "expense";
                          return (
                            <li
                              key={tx.id}
                              className="flex items-center justify-between gap-3 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                                  {tx.category}
                                  {tx.note ? ` · ${tx.note}` : ""}
                                </p>
                                <p className="text-xs text-[var(--text-muted)]">
                                  {formatShortDate(tx.date)} · {tx.wallet_name}
                                </p>
                              </div>
                              <span
                                className={`tabular-nums shrink-0 text-sm font-semibold ${
                                  isIncome
                                    ? "text-[var(--color-income)]"
                                    : isExpense
                                      ? "text-[var(--color-expense)]"
                                      : "text-[var(--color-transfer)]"
                                }`}
                              >
                                {isIncome ? "+" : isExpense ? "-" : ""}
                                {formatRupiah(tx.amount)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-6 lg:col-span-5">{quickEntryCard}</div>
            </div>
          </div>
        )}

        {activeTab === "ledger" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Card>
                <div className="border-b border-[var(--border-default)] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-medium text-[var(--text-primary)]">
                      Buku Besar Transaksi
                    </h2>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {pagination.total} catatan
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="filter-type" className="sr-only">
                        Filter jenis transaksi
                      </label>
                      <Select
                        value={filterType || "__all__"}
                        onValueChange={(val) => {
                          setFilterType(val === "__all__" ? "" : val);
                          setPage(1);
                        }}
                      >
                        <SelectTrigger id="filter-type">
                          <SelectValue placeholder="Semua Jenis" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Semua Jenis</SelectItem>
                          <SelectItem value="expense">Pengeluaran</SelectItem>
                          <SelectItem value="income">Pemasukan</SelectItem>
                          <SelectItem value="transfer">Transfer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label htmlFor="filter-wallet" className="sr-only">
                        Filter dompet
                      </label>
                      <Select
                        value={filterWalletId || "__all__"}
                        onValueChange={(val) => {
                          setFilterWalletId(val === "__all__" ? "" : val);
                          setPage(1);
                        }}
                      >
                        <SelectTrigger id="filter-wallet">
                          <SelectValue placeholder="Semua Dompet" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Semua Dompet</SelectItem>
                          {wallets.map((w) => (
                            <SelectItem key={w.id} value={String(w.id)}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label htmlFor="filter-search" className="sr-only">
                        Cari transaksi
                      </label>
                      <Input
                        id="filter-search"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Cari catatan atau kategori..."
                      />
                    </div>
                  </div>
                </div>

                {loading ? (
                  <div
                    role="status"
                    className="px-6 py-12 text-center text-sm text-[var(--text-secondary)]"
                  >
                    Memuat buku kas...
                  </div>
                ) : loadError ? (
                  <div role="alert" className="px-6 py-10 text-center">
                    <p className="text-sm text-[var(--color-expense)]">
                      {loadError}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void fetchLedger()}
                      className="mt-4"
                    >
                      Muat Ulang
                    </Button>
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="font-serif text-lg text-[var(--text-primary)]">
                      Belum ada catatan di {formatMonthLabel(month)}.
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      Catat pemasukan, pengeluaran, atau transfer lewat panel di
                      samping.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--ledger-divider)]">
                    {transactions.map((tx) => {
                      const isIncome = tx.type === "income";
                      const isExpense = tx.type === "expense";
                      const isTransfer = tx.type === "transfer";

                      return (
                        <li
                          key={tx.id}
                          className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[var(--ledger-row-hover)]"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span
                              className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--primitive-radius-md)] ${
                                isIncome
                                  ? "bg-[var(--color-income-bg)] text-[var(--color-income)]"
                                  : isExpense
                                    ? "bg-[var(--color-expense-bg)] text-[var(--color-expense)]"
                                    : "bg-[var(--color-transfer-bg)] text-[var(--color-transfer)]"
                              }`}
                            >
                              {isIncome ? (
                                <IconIncome className="h-4 w-4" />
                              ) : isExpense ? (
                                <IconExpense className="h-4 w-4" />
                              ) : (
                                <IconTransfer className="h-4 w-4" />
                              )}
                            </span>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                {tx.category}
                              </p>
                              {tx.note && (
                                <p className="truncate text-sm text-[var(--text-secondary)]">
                                  {tx.note}
                                </p>
                              )}
                              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                {formatShortDate(tx.date)} ·{" "}
                                {isTransfer && tx.to_wallet_name
                                  ? `${tx.wallet_name} ke ${tx.to_wallet_name}`
                                  : tx.wallet_name}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`tabular-nums text-sm font-semibold sm:text-base ${
                                isIncome
                                  ? "text-[var(--color-income)]"
                                  : isExpense
                                    ? "text-[var(--color-expense)]"
                                    : "text-[var(--color-transfer)]"
                              }`}
                            >
                              {isIncome ? "+" : isExpense ? "-" : ""}
                              {formatRupiah(tx.amount)}
                            </span>

                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "transaction",
                                  id: tx.id,
                                  title: "Hapus Transaksi?",
                                  description: `Catatan ${tx.category} sebesar ${formatRupiah(tx.amount)} pada ${formatShortDate(tx.date)} akan dihapus permanen dan saldo dompet akan disesuaikan.`,
                                })
                              }
                              aria-label={`Hapus transaksi ${tx.category} sebesar ${formatRupiah(tx.amount)}`}
                              className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                            >
                              <IconTrash className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!loading && !loadError && pagination.total > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-default)] px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums">
                        Menampilkan{" "}
                        {(pagination.page - 1) * pagination.pageSize + 1}–
                        {Math.min(
                          pagination.page * pagination.pageSize,
                          pagination.total
                        )}{" "}
                        dari {pagination.total}
                      </span>
                      <div className="w-24">
                        <Select
                          value={String(pageSize)}
                          onValueChange={(val) => {
                            setPageSize(Number(val));
                            setPage(1);
                          }}
                        >
                          <SelectTrigger
                            aria-label="Jumlah baris per halaman"
                            className="min-h-9 px-2.5 py-1 text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10 / hal</SelectItem>
                            <SelectItem value="20">20 / hal</SelectItem>
                            <SelectItem value="50">50 / hal</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pagination.page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Sebelumnya
                      </Button>
                      <span className="tabular-nums px-1 text-xs font-medium text-[var(--text-primary)]">
                        Hal {pagination.page} / {pagination.totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() =>
                          setPage((p) =>
                            Math.min(pagination.totalPages, p + 1)
                          )
                        }
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>

            <div className="lg:col-span-5">{quickEntryCard}</div>
          </div>
        )}

        {activeTab === "categories" && (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle>Tambah Kategori</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAddCategory} className="space-y-4">
                    <div>
                      <label
                        htmlFor="cat-name"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        Nama Kategori
                      </label>
                      <Input
                        id="cat-name"
                        type="text"
                        required
                        maxLength={40}
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Contoh: Kopi, Cicilan, Dividen"
                        className="mt-1.5"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="cat-type"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        Jenis Kategori
                      </label>
                      <Select
                        value={newCatType}
                        onValueChange={(val) =>
                          setNewCatType(val as CategoryType)
                        }
                      >
                        <SelectTrigger id="cat-type" className="mt-1.5">
                          <SelectValue placeholder="Pilih jenis kategori" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="expense">Pengeluaran</SelectItem>
                          <SelectItem value="income">Pemasukan</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {catError && (
                      <p
                        role="alert"
                        className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
                      >
                        {catError}
                      </p>
                    )}

                    {catNotice && (
                      <p
                        role="status"
                        className="rounded-[var(--input-radius)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]"
                      >
                        {catNotice}
                      </p>
                    )}

                    <Button
                      type="submit"
                      disabled={catSubmitting}
                      className="w-full"
                    >
                      {catSubmitting ? "Menyimpan..." : "Tambah Kategori"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle>Kategori Pengeluaran</CardTitle>
                </CardHeader>
                <CardContent>
                  {expenseCategories.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Belum ada kategori pengeluaran.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--ledger-divider)]">
                      {expenseCategories.map((cat) => (
                        <li
                          key={cat.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <span className="text-sm font-medium text-[var(--text-primary)]">
                            {cat.name}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setDeleteTarget({
                                kind: "category",
                                id: cat.id,
                                title: "Hapus Kategori?",
                                description: `Kategori "${cat.name}" akan dihapus dari daftar pilihan Anda. Transaksi lama yang memakai nama ini tetap aman.`,
                              })
                            }
                            aria-label={`Hapus kategori ${cat.name}`}
                            className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Kategori Pemasukan</CardTitle>
                </CardHeader>
                <CardContent>
                  {incomeCategories.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Belum ada kategori pemasukan.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--ledger-divider)]">
                      {incomeCategories.map((cat) => (
                        <li
                          key={cat.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <span className="text-sm font-medium text-[var(--text-primary)]">
                            {cat.name}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              setDeleteTarget({
                                kind: "category",
                                id: cat.id,
                                title: "Hapus Kategori?",
                                description: `Kategori "${cat.name}" akan dihapus dari daftar pilihan Anda. Transaksi lama yang memakai nama ini tetap aman.`,
                              })
                            }
                            aria-label={`Hapus kategori ${cat.name}`}
                            className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {activeTab === "wallets" && (
          <Card className="max-w-2xl">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Dompet Saya</CardTitle>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setWalletActionError("");
                  setWalletModalOpen(true);
                }}
              >
                <IconPlus className="h-4 w-4" />
                <span>Tambah Dompet</span>
              </Button>
            </CardHeader>
            <CardContent>
              {walletActionError && (
                <p
                  role="alert"
                  className="mb-4 rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
                >
                  {walletActionError}
                </p>
              )}

              <ul className="divide-y divide-[var(--ledger-divider)]">
                {wallets.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {w.name}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {KIND_LABELS[w.kind]}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums text-sm font-semibold text-[var(--text-primary)]">
                        {formatRupiah(w.balance)}
                      </span>
                      {wallets.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setDeleteTarget({
                              kind: "wallet",
                              id: w.id,
                              title: "Hapus Dompet?",
                              description: `Dompet "${w.name}" (${KIND_LABELS[w.kind]}) akan dihapus permanen jika sudah tidak memiliki riwayat transaksi.`,
                            })
                          }
                          aria-label={`Hapus dompet ${w.name}`}
                          className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                        >
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {activeTab === "profile" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Card>
                <CardHeader>
                  <CardTitle>Informasi Akun</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpdateUsername} className="space-y-4">
                    <div>
                      <label
                        htmlFor="profile-username"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        Username
                      </label>
                      <Input
                        id="profile-username"
                        type="text"
                        required
                        minLength={3}
                        maxLength={24}
                        value={profileUsername}
                        onChange={(e) => setProfileUsername(e.target.value)}
                        className="mt-1.5"
                      />
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        3 sampai 24 karakter (huruf kecil, angka, atau garis bawah).
                      </p>
                    </div>

                    {usernameError && (
                      <p
                        role="alert"
                        className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
                      >
                        {usernameError}
                      </p>
                    )}

                    {usernameNotice && (
                      <p
                        role="status"
                        className="rounded-[var(--input-radius)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]"
                      >
                        {usernameNotice}
                      </p>
                    )}

                    <Button type="submit" disabled={usernameSubmitting}>
                      {usernameSubmitting ? "Menyimpan..." : "Simpan Username"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-6">
              <Card>
                <CardHeader>
                  <CardTitle>Ubah PIN Keamanan</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleUpdatePin} className="space-y-4">
                    <div>
                      <label
                        htmlFor="current-pin"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        PIN Saat Ini
                      </label>
                      <Input
                        id="current-pin"
                        type="password"
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={8}
                        value={currentPin}
                        onChange={(e) =>
                          setCurrentPin(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="Masukkan PIN lama"
                        className="tabular-nums mt-1.5 tracking-widest"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="new-pin"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        PIN Baru (4 sampai 8 digit angka)
                      </label>
                      <Input
                        id="new-pin"
                        type="password"
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={8}
                        value={newPin}
                        onChange={(e) =>
                          setNewPin(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="Masukkan PIN baru"
                        className="tabular-nums mt-1.5 tracking-widest"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirm-pin"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        Konfirmasi PIN Baru
                      </label>
                      <Input
                        id="confirm-pin"
                        type="password"
                        inputMode="numeric"
                        required
                        minLength={4}
                        maxLength={8}
                        value={confirmPin}
                        onChange={(e) =>
                          setConfirmPin(e.target.value.replace(/\D/g, ""))
                        }
                        placeholder="Ulangi PIN baru"
                        className="tabular-nums mt-1.5 tracking-widest"
                      />
                    </div>

                    {pinError && (
                      <p
                        role="alert"
                        className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
                      >
                        {pinError}
                      </p>
                    )}

                    {pinNotice && (
                      <p
                        role="status"
                        className="rounded-[var(--input-radius)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]"
                      >
                        {pinNotice}
                      </p>
                    )}

                    <Button type="submit" disabled={pinSubmitting}>
                      {pinSubmitting ? "Menyimpan..." : "Simpan PIN Baru"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-[var(--text-secondary)] sm:px-6">
          <span>KasKu: Buku Kas Pribadi</span>
          <span>Data tersimpan di Supabase Postgres</span>
        </div>
      </footer>

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        onCreated={fetchLedger}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.title ?? ""}
        description={deleteTarget?.description ?? ""}
        confirmLabel="Ya, Hapus"
        loading={deleteLoading}
        onCancel={() => !deleteLoading && setDeleteTarget(null)}
        onConfirm={() => void executeDeleteTarget()}
      />
    </div>
  );
}
