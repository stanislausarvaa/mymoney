"use client";

import { useState } from "react";
import type { AuthUser } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { ThemeToggle } from "./ThemeToggle";
import { BrandLogo } from "./BrandLogo";

interface AuthViewProps {
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          pin: pin.trim(),
        }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Gagal memproses autentikasi.");
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <h1 className="sr-only">KasKu</h1>
            <BrandLogo size={30} />
            <span className="hidden text-xs text-[var(--text-secondary)] sm:inline">
              Buku Kas Pribadi
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full grid-cols-1 items-center gap-10 lg:grid-cols-12">
          {/* Editorial Left Column (Desktop) */}
          <div className="hidden space-y-6 lg:col-span-7 lg:block lg:pr-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-[var(--color-brand)]">
              Buku Kas Pribadi
            </p>
            <h2 className="font-serif text-4xl font-medium leading-tight tracking-tight text-[var(--text-primary)] xl:text-5xl">
              Catat arus kas harian dengan tenang, rapi, dan terukur.
            </h2>
            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              Kelola pemasukan, pengeluaran, dan transfer antar dompet dalam satu
              buku kas modern. Hubungkan Gmail untuk mendeteksi notifikasi bank
              dan e-wallet secara otomatis.
            </p>

            <div className="grid max-w-xl grid-cols-3 gap-4 border-t border-[var(--border-default)] pt-6">
              <div>
                <p className="font-serif text-lg font-medium text-[var(--text-primary)]">
                  Multi-Dompet
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Tunai, rekening bank, dan e-wallet terpisah rapi.
                </p>
              </div>
              <div>
                <p className="font-serif text-lg font-medium text-[var(--text-primary)]">
                  Auto-Gmail
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Deteksi transaksi &amp; transfer mandiri otomatis.
                </p>
              </div>
              <div>
                <p className="font-serif text-lg font-medium text-[var(--text-primary)]">
                  Akses PIN
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Ringkas dengan username dan PIN terenkripsi.
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <div className="mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
            <SpotlightCard className="w-full p-6 sm:p-8">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-medium text-[var(--text-primary)]">
                  {mode === "login" ? "Masuk ke Buku Kas" : "Buat Akun Baru"}
                </h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  {mode === "login"
                    ? "Gunakan username dan PIN Anda untuk membuka catatan keuangan."
                    : "Daftar langsung dengan username dan PIN 4 sampai 8 digit angka."}
                </p>
              </div>

              <div
                role="group"
                aria-label="Pilih mode autentikasi"
                className="mt-5 grid grid-cols-2 gap-2 rounded-[var(--btn-radius)] bg-[var(--bg-subtle)] p-1"
              >
                <button
                  type="button"
                  aria-pressed={mode === "login"}
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className={`min-h-11 rounded-[var(--primitive-radius-sm)] text-sm font-medium transition-colors ${
                    mode === "login"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "register"}
                  onClick={() => {
                    setMode("register");
                    setError("");
                  }}
                  className={`min-h-11 rounded-[var(--primitive-radius-sm)] text-sm font-medium transition-colors ${
                    mode === "register"
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  Daftar Akun
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    Username
                  </label>
                  <Input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: arvas"
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-pin"
                    className="block text-sm font-medium text-[var(--text-primary)]"
                  >
                    PIN (4 sampai 8 digit angka)
                  </label>
                  <Input
                    id="auth-pin"
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4,8}"
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    minLength={4}
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                    placeholder="Masukkan PIN angka"
                    className="tabular-nums mt-1.5 tracking-widest"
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

                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting
                    ? "Memproses..."
                    : mode === "login"
                      ? "Masuk"
                      : "Daftar & Mulai Mencatat"}
                </Button>
              </form>
            </SpotlightCard>
          </div>
        </div>
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-[var(--text-secondary)] sm:px-6">
          <span>KasKu: Buku Kas Pribadi</span>
          <span>Data tersimpan di Supabase Postgres</span>
        </div>
      </footer>
    </div>
  );
}
