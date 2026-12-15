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

-- Multi-Gmail OAuth2 Integration & Auto-Parse Logs
CREATE TABLE IF NOT EXISTS public.gmail_accounts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  refresh_token_enc TEXT NOT NULL,
  default_wallet_id BIGINT REFERENCES public.wallets(id) ON DELETE SET NULL,
  auto_record BOOLEAN NOT NULL DEFAULT true,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, email)
);

CREATE INDEX IF NOT EXISTS idx_gmail_accounts_user_id ON public.gmail_accounts (user_id);

CREATE TABLE IF NOT EXISTS public.email_import_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  gmail_account_id BIGINT NOT NULL REFERENCES public.gmail_accounts(id) ON DELETE CASCADE,
  gmail_message_id TEXT NOT NULL,
  sender TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  parsed_amount BIGINT,
  parsed_type TEXT CHECK (parsed_type IN ('income', 'expense')),
  parsed_category TEXT,
  parsed_date DATE,
  status TEXT NOT NULL CHECK (status IN ('recorded', 'pending', 'ignored')),
  transaction_id BIGINT REFERENCES public.transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (gmail_account_id, gmail_message_id)
);

CREATE INDEX IF NOT EXISTS idx_email_import_logs_user_id ON public.email_import_logs (user_id, created_at DESC);

-- Bank & E-Wallet Email Source Rules (per-user mapping to wallets)
CREATE TABLE IF NOT EXISTS public.email_sources (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sender_pattern TEXT NOT NULL,
  wallet_id BIGINT REFERENCES public.wallets(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, sender_pattern)
);

CREATE INDEX IF NOT EXISTS idx_email_sources_user_id ON public.email_sources (user_id);

-- Optional account number / phone / VA on wallets for auto-transfer detection
ALTER TABLE public.wallets ADD COLUMN IF NOT EXISTS account_number TEXT NOT NULL DEFAULT '';
