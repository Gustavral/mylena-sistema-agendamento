-- Studio Mylena Sophia — esquema do banco (Postgres)
CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER,
  category TEXT NOT NULL DEFAULT 'unhas',
  description TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS availability (
  id SERIAL PRIMARY KEY,
  date DATE NOT NULL,
  city TEXT NOT NULL DEFAULT 'Iguaba Grande',
  status TEXT NOT NULL DEFAULT 'disponivel',
  blocked_times TEXT NOT NULL DEFAULT '',
  UNIQUE (date)
);
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_whatsapp TEXT NOT NULL,
  services JSONB NOT NULL DEFAULT '[]',
  total_cents INTEGER NOT NULL DEFAULT 0,
  date DATE NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bookings_date_time ON bookings (date, time, status);
CREATE TABLE IF NOT EXISTS admin_users (
  id SERIAL PRIMARY KEY,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS admin_sessions (
  token TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
