-- Multi-store SaaS foundation for Myteck Shop.
-- Each seller owns an isolated store; customers remain platform users.

CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT,
  logo_key TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  country TEXT NOT NULL DEFAULT 'Cameroon',
  currency TEXT NOT NULL DEFAULT 'XAF',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending','active','suspended','closed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stores_owner ON stores(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_stores_status ON stores(status);

CREATE TABLE IF NOT EXISTS store_memberships (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner','admin','manager','staff')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(store_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_store_memberships_user ON store_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_store_memberships_store ON store_memberships(store_id);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  product_limit INTEGER NOT NULL CHECK (product_limit >= 0),
  service_limit INTEGER NOT NULL CHECK (service_limit >= 0),
  storage_limit_bytes INTEGER NOT NULL CHECK (storage_limit_bytes >= 0),
  staff_limit INTEGER NOT NULL DEFAULT 1 CHECK (staff_limit >= 1),
  monthly_price_minor INTEGER CHECK (monthly_price_minor IS NULL OR monthly_price_minor >= 0),
  yearly_price_minor INTEGER CHECK (yearly_price_minor IS NULL OR yearly_price_minor >= 0),
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Limits are initial proposals and can be adjusted from platform administration.
-- Paid plans remain inactive until their prices and payment process are configured.
INSERT OR IGNORE INTO subscription_plans
(id, code, name, description, product_limit, service_limit, storage_limit_bytes, staff_limit, monthly_price_minor, yearly_price_minor, is_active)
VALUES
('plan-free', 'free', 'Découverte', 'Pour démarrer une petite boutique.', 20, 5, 104857600, 1, 0, 0, 1),
('plan-starter', 'starter', 'Starter', 'Pour les boutiques en croissance.', 100, 25, 1073741824, 2, NULL, NULL, 0),
('plan-business', 'business', 'Business', 'Pour les boutiques avec un catalogue important.', 500, 100, 5368709120, 5, NULL, NULL, 0),
('plan-premium', 'premium', 'Premium', 'Pour les boutiques à forte activité.', 2000, 500, 21474836480, 15, NULL, NULL, 0);

CREATE TABLE IF NOT EXISTS store_subscriptions (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'trialing' CHECK (status IN ('trialing','active','past_due','cancelled','expired')),
  starts_at TEXT NOT NULL DEFAULT (datetime('now')),
  trial_ends_at TEXT,
  current_period_start TEXT,
  current_period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0 CHECK (cancel_at_period_end IN (0,1)),
  payment_provider TEXT,
  provider_subscription_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_store_subscriptions_store ON store_subscriptions(store_id, created_at);
CREATE INDEX IF NOT EXISTS idx_store_subscriptions_status ON store_subscriptions(status);

CREATE TABLE IF NOT EXISTS store_settings_by_store (
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(store_id, key)
);

CREATE TABLE IF NOT EXISTS store_domains (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  hostname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  is_verified INTEGER NOT NULL DEFAULT 0 CHECK (is_verified IN (0,1)),
  is_primary INTEGER NOT NULL DEFAULT 0 CHECK (is_primary IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_store_domains_store ON store_domains(store_id);

ALTER TABLE categories ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_categories_store ON categories(store_id);
ALTER TABLE products ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id);
ALTER TABLE products ADD COLUMN item_type TEXT NOT NULL DEFAULT 'product' CHECK (item_type IN ('product','service'));
ALTER TABLE carts ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_carts_store ON carts(store_id);
ALTER TABLE orders ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_orders_store ON orders(store_id);
ALTER TABLE coupons ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_coupons_store ON coupons(store_id);
ALTER TABLE inventory_movements ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_inventory_store ON inventory_movements(store_id);
ALTER TABLE audit_logs ADD COLUMN store_id TEXT REFERENCES stores(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_audit_store ON audit_logs(store_id, created_at);
