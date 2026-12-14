import { Suspense } from "react";
import { LedgerApp } from "@/components/LedgerApp";
import { getSessionUser } from "@/lib/auth";

async function SessionGate() {
  const user = await getSessionUser();
  return <LedgerApp initialUser={user} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-[var(--text-secondary)]">
          Memuat KasKu...
        </div>
      }
    >
      <SessionGate />
    </Suspense>
  );
}
