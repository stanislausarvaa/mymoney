"use client";

import { useState } from "react";
import type { Category, Transaction, TransactionType, Wallet } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface EditTransactionModalProps {
  transaction: Transaction | null;
  wallets: Wallet[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function EditTransactionModal({
  transaction,
  wallets,
  categories,
  onClose,
  onSaved,
}: EditTransactionModalProps) {
  return (
    <Dialog open={transaction !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        {transaction && (
          <EditTransactionForm
            key={transaction.id}
            transaction={transaction}
            wallets={wallets}
            categories={categories}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditTransactionForm({
  transaction,
  wallets,
  categories,
  onClose,
  onSaved,
}: {
  transaction: Transaction;
  wallets: Wallet[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [type, setType] = useState<TransactionType>(transaction.type);
  const [amount, setAmount] = useState<string>(String(transaction.amount));
  const [date, setDate] = useState<string>(transaction.date);
  const [walletId, setWalletId] = useState<string>(String(transaction.wallet_id));
  const [toWalletId, setToWalletId] = useState<string>(
    transaction.to_wallet_id ? String(transaction.to_wallet_id) : ""
  );
  const [category, setCategory] = useState<string>(transaction.category);
  const [note, setNote] = useState<string>(transaction.note);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const activeCategories = categories.filter(
    (c) => c.type === (type === "income" ? "income" : "expense")
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const numericAmount = Number(amount.replace(/[^\d]/g, ""));
    if (!Number.isInteger(numericAmount) || numericAmount <= 0) {
      setError("Masukkan nominal lebih dari 0.");
      return;
    }

    if (type === "transfer" && (!toWalletId || toWalletId === walletId)) {
      setError("Pilih dompet tujuan yang berbeda dari dompet sumber.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/transactions/${transaction.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          amount: numericAmount,
          category: type === "transfer" ? "Transfer" : category,
          note: note.trim(),
          date,
          wallet_id: Number(walletId),
          to_wallet_id: type === "transfer" ? Number(toWalletId) : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal memperbarui transaksi.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Edit Transaksi</DialogTitle>
        <DialogDescription>
          Perbarui nominal, kategori, dompet, tanggal, atau catatan transaksi.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div
          role="group"
          aria-label="Jenis transaksi"
          className="grid grid-cols-3 gap-1.5 rounded-[var(--btn-radius)] bg-[var(--bg-subtle)] p-1"
        >
          {(
            [
              { id: "expense", label: "Pengeluaran" },
              { id: "income", label: "Pemasukan" },
              { id: "transfer", label: "Transfer" },
            ] as const
          ).map((item) => {
            const active = type === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setType(item.id);
                  if (item.id !== "transfer") {
                    const first = categories.find((c) => c.type === item.id);
                    if (first) setCategory(first.name);
                  }
                }}
                className={`min-h-10 rounded-[var(--primitive-radius-sm)] text-xs font-medium transition-colors ${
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

        <div>
          <label
            htmlFor="edit-tx-amount"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Nominal (Rp)
          </label>
          <div className="mt-1.5">
            <CurrencyInput
              id="edit-tx-amount"
              required
              value={amount}
              onChange={setAmount}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="edit-tx-date"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Tanggal
            </label>
            <DatePicker
              id="edit-tx-date"
              value={date}
              onChange={setDate}
              className="mt-1.5"
            />
          </div>
          <div>
            <label
              htmlFor="edit-tx-wallet"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              {type === "transfer" ? "Dari Dompet" : "Dompet"}
            </label>
            <Select value={walletId} onValueChange={setWalletId}>
              <SelectTrigger id="edit-tx-wallet" className="mt-1.5">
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

        {type === "transfer" ? (
          <div>
            <label
              htmlFor="edit-tx-to-wallet"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Ke Dompet
            </label>
            <Select value={toWalletId} onValueChange={setToWalletId}>
              <SelectTrigger id="edit-tx-to-wallet" className="mt-1.5">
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
            <label
              htmlFor="edit-tx-category"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Kategori
            </label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="edit-tx-category" className="mt-1.5">
                <SelectValue placeholder="Pilih kategori" />
              </SelectTrigger>
              <SelectContent>
                {activeCategories.map((c) => (
                  <SelectItem key={c.id} value={c.name}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div>
          <label
            htmlFor="edit-tx-note"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Catatan
          </label>
          <Input
            id="edit-tx-note"
            type="text"
            maxLength={160}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1.5"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
          >
            {error}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Menyimpan..." : "Simpan Perubahan"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
