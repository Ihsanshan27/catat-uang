ALTER TABLE debts ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_debts_sort ON debts(user_id, direction, status, sort_order ASC);
