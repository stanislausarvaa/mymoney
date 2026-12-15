"use client";

import { useState } from "react";
import { WALLET_KINDS, type Wallet } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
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

interface WalletModalProps {
  open: boolean;
  wallet?: Wallet | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function WalletModal({
  open,
  wallet = null,
  onClose,
  onSaved,
}: WalletModalProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        {open && (
          <WalletForm
            key={wallet ? `edit-${wallet.id}` : "create"}
            wallet={wallet}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function WalletForm({
  wallet,
  onClose,
  onSaved,
}: {
  wallet: Wallet | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const isEdit = wallet !== null;
  const [name, setName] = useState(wallet?.name ?? "");
  const [kind, setKind] = useState<"cash" | "bank" | "ewallet">(
    wallet?.kind ?? "bank"
  );
  const [accountNumber, setAccountNumber] = useState(
    wallet?.account_number ?? ""
  );
  const [initialBalance, setInitialBalance] = useState(
    String(wallet?.initial_balance ?? 0)
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const parsedBalance = Number(initialBalance.replace(/[^\d]/g, "") || "0");
    if (!name.trim()) {
      setError("Nama dompet wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const url = isEdit ? `/api/wallets/${wallet.id}` : "/api/wallets";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          kind,
          account_number: accountNumber.trim(),
          initial_balance: parsedBalance,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan dompet.");
        return;
      }
      await onSaved();
      onClose();
    } catch {
      setError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isEdit ? "Edit Dompet" : "Tambah Dompet Baru"}
        </DialogTitle>
        <DialogDescription>
          {isEdit
            ? "Ubah nama, jenis, atau saldo awal dompet Anda."
            : "Pisahkan saldo tunai, rekening bank, atau e-wallet Anda."}
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="wallet-name"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Nama Dompet
          </label>
          <Input
            id="wallet-name"
            type="text"
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Tabungan Darurat, GoPay"
            className="mt-1.5"
          />
        </div>

        <div>
          <label
            htmlFor="wallet-kind"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Jenis Dompet
          </label>
          <Select
            value={kind}
            onValueChange={(val) =>
              setKind(val as "cash" | "bank" | "ewallet")
            }
          >
            <SelectTrigger id="wallet-kind" className="mt-1.5">
              <SelectValue placeholder="Pilih jenis dompet" />
            </SelectTrigger>
            <SelectContent>
              {WALLET_KINDS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label
            htmlFor="wallet-account-number"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            No. Rekening / No. HP / VA (opsional)
          </label>
          <Input
            id="wallet-account-number"
            type="text"
            maxLength={40}
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="Contoh: 08123456789 atau 9012345678"
            className="tabular-nums mt-1.5"
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Dipakai untuk mendeteksi transfer otomatis antar dompet sendiri dari
            email.
          </p>
        </div>

        <div>
          <label
            htmlFor="wallet-balance"
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            Saldo Awal (Rp)
          </label>
          <div className="mt-1.5">
            <CurrencyInput
              id="wallet-balance"
              value={initialBalance === "0" ? "" : initialBalance}
              onChange={(val) => setInitialBalance(val || "0")}
              placeholder="0"
            />
          </div>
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
            {submitting
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Perubahan"
                : "Simpan Dompet"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
