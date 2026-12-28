CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'circle',
  color TEXT NOT NULL DEFAULT '#98989D',
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')) DEFAULT 'expense',
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  amount REAL NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')) DEFAULT 'expense',
  category_id TEXT,
  description TEXT NOT NULL DEFAULT '',
  raw_input TEXT,
  transaction_date TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS budgets (
  month_year TEXT PRIMARY KEY,
  amount_limit REAL NOT NULL CHECK (amount_limit >= 0)
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS category_budgets (
  month_year TEXT NOT NULL,
  category_id TEXT NOT NULL,
  amount_limit REAL NOT NULL CHECK (amount_limit >= 0),
  PRIMARY KEY (month_year, category_id),
  FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recurring (
  id TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')) DEFAULT 'expense',
  category_id TEXT,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 0 AND 28) DEFAULT 1, -- 0 = akhir bulan
  is_active INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions (transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions (category_id);
CREATE INDEX IF NOT EXISTS idx_category_budgets_month ON category_budgets (month_year);
