CREATE TABLE categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#FF3B47'
);

CREATE TABLE subcategories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL
);

CREATE TABLE commitments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('recurring', 'installment', 'special')),
  description TEXT NOT NULL,
  category_id INTEGER REFERENCES categories(id),
  subcategory_id INTEGER REFERENCES subcategories(id),
  amount_cents INTEGER NOT NULL,
  total_installments INTEGER,
  start_month TEXT NOT NULL,
  due_day INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('income', 'expense')),
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  month TEXT NOT NULL,
  due_day INTEGER,
  category_id INTEGER REFERENCES categories(id),
  subcategory_id INTEGER REFERENCES subcategories(id),
  commitment_id INTEGER REFERENCES commitments(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  payment_key TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE day_offs (
  date TEXT PRIMARY KEY
);

CREATE TABLE balance_anchors (
  month TEXT PRIMARY KEY,
  balance_cents INTEGER NOT NULL
);

CREATE TABLE reconciliation_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  external_id TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  month TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'matched', 'ignored'))
);

INSERT INTO categories (name, color) VALUES
  ('Moradia', '#FF3B47'),
  ('Transporte', '#FF7A59'),
  ('Alimentação', '#FFB35C'),
  ('Assinaturas', '#C792EA'),
  ('Saúde', '#57C7E3'),
  ('Lazer', '#7EE8A2'),
  ('Compras', '#F78FB3'),
  ('Outros', '#9A9A9A');
