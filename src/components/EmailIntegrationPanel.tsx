"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, RefreshCw, Plus, Check } from "lucide-react";
import type { Wallet } from "@/lib/types";
import { formatRupiah, formatShortDate } from "@/lib/format";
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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IconTrash } from "./Icons";

interface GmailAccount {
  id: number;
  email: string;
  default_wallet_id: number | null;
  auto_record: boolean;
  last_synced_at: string | null;
}

interface EmailSource {
  id: number;
  label: string;
  sender_pattern: string;
  wallet_id: number | null;
  is_active: boolean;
}

interface EmailLog {
  id: number;
  sender: string;
  subject: string;
  parsed_amount: number | null;
  parsed_type: "income" | "expense" | null;
  parsed_category: string | null;
  parsed_date: string | null;
  status: "recorded" | "pending" | "ignored";
  created_at: string;
}

const PRESET_SOURCES = [
  { label: "BCA", sender_pattern: "bca.co.id" },
  { label: "Mandiri", sender_pattern: "bankmandiri.co.id" },
  { label: "BRI", sender_pattern: "bri.co.id" },
  { label: "BNI", sender_pattern: "bni.co.id" },
  { label: "Bank Jago", sender_pattern: "jago.com" },
  { label: "SeaBank", sender_pattern: "seabank.co.id" },
  { label: "GoPay", sender_pattern: "gojek.com" },
  { label: "OVO", sender_pattern: "ovo.id" },
  { label: "DANA", sender_pattern: "dana.id" },
  { label: "ShopeePay", sender_pattern: "shopee.co.id" },
] as const;

interface EmailIntegrationPanelProps {
  wallets: Wallet[];
  onSynced: () => Promise<void>;
}

export function EmailIntegrationPanel({
  wallets,
  onSynced,
}: EmailIntegrationPanelProps) {
  const [accounts, setAccounts] = useState<GmailAccount[]>([]);
  const [sources, setSources] = useState<EmailSource[]>([]);
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Custom source form
  const [customLabel, setCustomLabel] = useState("");
  const [customSender, setCustomSender] = useState("");
  const [customWalletId, setCustomWalletId] = useState("__default__");
  const [addingSource, setAddingSource] = useState(false);

  // Confirm delete dialogs
  const [disconnectTarget, setDisconnectTarget] =
    useState<GmailAccount | null>(null);
  const [deleteSourceTarget, setDeleteSourceTarget] =
    useState<EmailSource | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [gmailRes, sourcesRes] = await Promise.all([
        fetch("/api/integrations/gmail", { cache: "no-store" }),
        fetch("/api/integrations/gmail/sources", { cache: "no-store" }),
      ]);
      const gmailData = (await gmailRes.json()) as {
        accounts?: GmailAccount[];
        logs?: EmailLog[];
        error?: string;
      };
      const sourcesData = (await sourcesRes.json()) as {
        sources?: EmailSource[];
        error?: string;
      };
      if (!gmailRes.ok) {
        setError(gmailData.error ?? "Gagal memuat integrasi Gmail.");
        return;
      }
      setAccounts(gmailData.accounts ?? []);
      setLogs(gmailData.logs ?? []);
      if (sourcesRes.ok) {
        setSources(sourcesData.sources ?? []);
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/integrations/gmail", { cache: "no-store" }),
      fetch("/api/integrations/gmail/sources", { cache: "no-store" }),
    ])
      .then(async ([gmailRes, sourcesRes]) => {
        const gmailData = (await gmailRes.json()) as {
          accounts?: GmailAccount[];
          logs?: EmailLog[];
          error?: string;
        };
        const sourcesData = (await sourcesRes.json()) as {
          sources?: EmailSource[];
        };
        if (cancelled) return;
        if (!gmailRes.ok) {
          setError(gmailData.error ?? "Gagal memuat integrasi Gmail.");
          setLoading(false);
          return;
        }
        setAccounts(gmailData.accounts ?? []);
        setLogs(gmailData.logs ?? []);
        if (sourcesRes.ok) setSources(sourcesData.sources ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("Tidak dapat terhubung ke server.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSync() {
    setSyncing(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/integrations/gmail/sync", {
        method: "POST",
      });
      const data = (await res.json()) as {
        scanned?: number;
        recorded?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyinkronkan Gmail.");
        return;
      }
      setNotice(
        `Sinkronisasi selesai: ${data.scanned ?? 0} email baru dipindai, ${data.recorded ?? 0} transaksi otomatis dicatat.`
      );
      await loadData();
      await onSynced();
    } catch {
      setError("Terjadi gangguan jaringan saat sinkronisasi.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleChangeWallet(accountId: number, walletId: string) {
    setError("");
    try {
      const res = await fetch(`/api/integrations/gmail/${accountId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ default_wallet_id: Number(walletId) }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Gagal memperbarui dompet default.");
        return;
      }
      await loadData();
    } catch {
      setError("Gagal memperbarui dompet default.");
    }
  }

  async function handleAddSource(
    label: string,
    senderPattern: string,
    walletId: string | null = null
  ) {
    setError("");
    setAddingSource(true);
    try {
      const res = await fetch("/api/integrations/gmail/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          sender_pattern: senderPattern,
          wallet_id: walletId && walletId !== "__default__" ? Number(walletId) : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal menambahkan sumber deteksi.");
        return;
      }
      await loadData();
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setAddingSource(false);
    }
  }

  async function handleAddCustomSource(e: React.FormEvent) {
    e.preventDefault();
    if (!customLabel.trim() || !customSender.trim()) return;
    await handleAddSource(
      customLabel.trim(),
      customSender.trim(),
      customWalletId
    );
    setCustomLabel("");
    setCustomSender("");
    setCustomWalletId("__default__");
  }

  async function handleUpdateSource(
    sourceId: number,
    patch: { is_active?: boolean; wallet_id?: number | null }
  ) {
    setError("");
    try {
      const res = await fetch(`/api/integrations/gmail/sources/${sourceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Gagal memperbarui sumber.");
        return;
      }
      await loadData();
    } catch {
      setError("Gagal memperbarui sumber.");
    }
  }

  async function confirmDisconnect() {
    if (!disconnectTarget) return;
    setDialogLoading(true);
    try {
      const res = await fetch(
        `/api/integrations/gmail/${disconnectTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Gagal memutuskan akun Gmail.");
        return;
      }
      setDisconnectTarget(null);
      await loadData();
    } finally {
      setDialogLoading(false);
    }
  }

  async function confirmDeleteSource() {
    if (!deleteSourceTarget) return;
    setDialogLoading(true);
    try {
      const res = await fetch(
        `/api/integrations/gmail/sources/${deleteSourceTarget.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Gagal menghapus sumber.");
        return;
      }
      setDeleteSourceTarget(null);
      await loadData();
    } finally {
      setDialogLoading(false);
    }
  }

  const existingPatterns = new Set(
    sources.map((s) => s.sender_pattern.toLowerCase())
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Integrasi Multi-Gmail</CardTitle>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Hubungkan satu atau beberapa akun Gmail untuk mendeteksi email
              notifikasi transaksi bank &amp; e-wallet secara otomatis.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {accounts.length > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={syncing}
                onClick={() => void handleSync()}
              >
                <RefreshCw
                  className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>
                  {syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
                </span>
              </Button>
            )}
            <Button
              type="button"
              onClick={() => {
                window.location.href = "/api/integrations/gmail/connect";
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Hubungkan Gmail</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-[var(--input-radius)] bg-[var(--color-expense-bg)] px-3 py-2 text-sm text-[var(--color-expense)]"
            >
              {error}
            </p>
          )}

          {notice && (
            <p
              role="status"
              className="mb-4 rounded-[var(--input-radius)] bg-[var(--color-income-bg)] px-3 py-2 text-sm text-[var(--color-income)]"
            >
              {notice}
            </p>
          )}

          {loading ? (
            <p role="status" className="py-6 text-sm text-[var(--text-secondary)]">
              Memuat akun Gmail terhubung...
            </p>
          ) : accounts.length === 0 ? (
            <div className="rounded-[var(--input-radius)] border border-dashed border-[var(--border-strong)] p-6 text-center">
              <Mail
                className="mx-auto h-6 w-6 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <p className="mt-2 font-serif text-base text-[var(--text-primary)]">
                Belum ada akun Gmail yang terhubung.
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Klik tombol &quot;Hubungkan Gmail&quot; di atas untuk memberi
                izin baca (read-only) ke kotak masuk Anda.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--ledger-divider)]">
              {accounts.map((acc) => (
                <li
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {acc.email}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {acc.last_synced_at
                        ? `Terakhir sinkron: ${new Date(acc.last_synced_at).toLocaleString("id-ID")}`
                        : "Belum pernah disinkronkan"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-44">
                      <Select
                        value={
                          acc.default_wallet_id
                            ? String(acc.default_wallet_id)
                            : ""
                        }
                        onValueChange={(val) =>
                          void handleChangeWallet(acc.id, val)
                        }
                      >
                        <SelectTrigger
                          aria-label={`Dompet default untuk ${acc.email}`}
                        >
                          <SelectValue placeholder="Dompet default" />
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

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDisconnectTarget(acc)}
                      aria-label={`Putuskan akun ${acc.email}`}
                      className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Bank & E-Wallet Sources */}
      <Card>
        <CardHeader>
          <CardTitle>Sumber Deteksi Bank &amp; E-Wallet</CardTitle>
          <p className="text-sm text-[var(--text-secondary)]">
            Pilih bank atau e-wallet yang ingin dipindai agar email promo tidak
            ikut tercatat, lalu arahkan masing-masing ke dompet tujuannya.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--text-secondary)]">
              Preset Cepat (Klik untuk Menambahkan)
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_SOURCES.map((preset) => {
                const added = existingPatterns.has(preset.sender_pattern);
                return (
                  <Button
                    key={preset.sender_pattern}
                    type="button"
                    size="sm"
                    variant={added ? "ghost" : "outline"}
                    disabled={added || addingSource}
                    onClick={() =>
                      void handleAddSource(preset.label, preset.sender_pattern)
                    }
                  >
                    {added ? (
                      <Check className="h-3.5 w-3.5 text-[var(--color-income)]" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{preset.label}</span>
                  </Button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAddCustomSource}
            className="grid grid-cols-1 gap-3 border-t border-[var(--border-default)] pt-4 sm:grid-cols-12"
          >
            <div className="sm:col-span-3">
              <label htmlFor="source-label" className="sr-only">
                Nama Bank atau Sumber
              </label>
              <Input
                id="source-label"
                type="text"
                maxLength={40}
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Nama (mis. Blu)"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="source-sender" className="sr-only">
                Domain atau Email Pengirim
              </label>
              <Input
                id="source-sender"
                type="text"
                maxLength={100}
                value={customSender}
                onChange={(e) => setCustomSender(e.target.value)}
                placeholder="Domain pengirim (mis. blubybcadigital.id)"
              />
            </div>
            <div className="sm:col-span-3">
              <Select
                value={customWalletId}
                onValueChange={setCustomWalletId}
              >
                <SelectTrigger aria-label="Dompet tujuan sumber custom">
                  <SelectValue placeholder="Dompet tujuan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__default__">Ikuti default Gmail</SelectItem>
                  {wallets.map((w) => (
                    <SelectItem key={w.id} value={String(w.id)}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button
                type="submit"
                disabled={
                  addingSource || !customLabel.trim() || !customSender.trim()
                }
                className="w-full"
              >
                Tambah
              </Button>
            </div>
          </form>

          {sources.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              Belum ada sumber dipilih. Jika kosong, sinkronisasi akan memindai
              email transaksi umum.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--ledger-divider)] border-t border-[var(--border-default)]">
              {sources.map((src) => (
                <li
                  key={src.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {src.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      from:{src.sender_pattern}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={src.is_active ? "outline" : "ghost"}
                      onClick={() =>
                        void handleUpdateSource(src.id, {
                          is_active: !src.is_active,
                        })
                      }
                    >
                      {src.is_active ? "Aktif" : "Nonaktif"}
                    </Button>

                    <div className="w-44">
                      <Select
                        value={
                          src.wallet_id ? String(src.wallet_id) : "__default__"
                        }
                        onValueChange={(val) =>
                          void handleUpdateSource(src.id, {
                            wallet_id:
                              val === "__default__" ? null : Number(val),
                          })
                        }
                      >
                        <SelectTrigger aria-label={`Dompet untuk ${src.label}`}>
                          <SelectValue placeholder="Dompet tujuan" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__default__">
                            Ikuti default Gmail
                          </SelectItem>
                          {wallets.map((w) => (
                            <SelectItem key={w.id} value={String(w.id)}>
                              {w.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteSourceTarget(src)}
                      aria-label={`Hapus sumber ${src.label}`}
                      className="text-[var(--text-muted)] hover:bg-[var(--color-expense-bg)] hover:text-[var(--color-expense)]"
                    >
                      <IconTrash className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      </div>

      <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
      <Card>
        <CardHeader>
          <CardTitle>Riwayat Deteksi Email</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="py-4 text-sm text-[var(--text-secondary)]">
              Belum ada email yang dipindai.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--ledger-divider)]">
              {logs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {log.subject || "(Tanpa subjek)"}
                    </p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {log.sender}
                      {log.parsed_date
                        ? ` · ${formatShortDate(log.parsed_date)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-right">
                    {log.status === "recorded" && log.parsed_amount ? (
                      <span
                        className={`tabular-nums text-sm font-semibold ${
                          log.parsed_type === "income"
                            ? "text-[var(--color-income)]"
                            : "text-[var(--color-expense)]"
                        }`}
                      >
                        {log.parsed_type === "income" ? "+" : "-"}
                        {formatRupiah(log.parsed_amount)}
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        Diabaikan
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      </div>

      <ConfirmDialog
        open={disconnectTarget !== null}
        title="Putuskan Akun Gmail?"
        description={`Akses baca untuk ${disconnectTarget?.email ?? ""} akan dihapus dari KasKu. Transaksi yang sudah tercatat tidak akan terhapus.`}
        confirmLabel="Ya, Putuskan"
        loading={dialogLoading}
        onCancel={() => !dialogLoading && setDisconnectTarget(null)}
        onConfirm={() => void confirmDisconnect()}
      />

      <ConfirmDialog
        open={deleteSourceTarget !== null}
        title="Hapus Sumber Deteksi?"
        description={`Sumber "${deleteSourceTarget?.label ?? ""}" (${deleteSourceTarget?.sender_pattern ?? ""}) akan dihapus dari daftar pemindaian email.`}
        confirmLabel="Ya, Hapus"
        loading={dialogLoading}
        onCancel={() => !dialogLoading && setDeleteSourceTarget(null)}
        onConfirm={() => void confirmDeleteSource()}
      />
    </div>
  );
}
