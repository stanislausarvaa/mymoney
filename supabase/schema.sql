-- KasKu (Buku Kas Pribadi) — Supabase Postgres Schema (Multi-User + Kategori)

CREATE TABLE IF NOT EXISTS public.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sessions (
  token TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON public.sessions (user_id);

CREATE TABLE IF NOT EXISTS public.categories (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, type, name)
);

CREATE INDEX IF NOT EXISTS idx_categories_user_id ON public.categories (user_id);

-- Recreate wallets & transactions with user_id if migrating from v1 (empty tables)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'wallets'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'wallets' AND column_name = 'user_id'
  ) THEN
    DROP TABLE IF EXISTS public.transactions;
    DROP TABLE IF EXISTS public.wallets;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.wallets (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('cash', 'bank', 'ewallet')),
  initial_balance BIGINT NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_wallets_user_id ON public.wallets (user_id);

CREATE TABLE IF NOT EXISTS public.transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount BIGINT NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  date DATE NOT NULL,
  wallet_id BIGINT NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  to_wallet_id BIGINT REFERENCES public.wallets(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT transfer_target_check CHECK (
    (type = 'transfer' AND to_wallet_id IS NOT NULL AND to_wallet_id <> wallet_id)
    OR (type <> 'transfer' AND to_wallet_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date
  ON public.transactions (user_id, date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_wallet_id
  ON public.transactions (wallet_id);

CREATE INDEX IF NOT EXISTS idx_transactions_to_wallet_id
  ON public.transactions (to_wallet_id);
