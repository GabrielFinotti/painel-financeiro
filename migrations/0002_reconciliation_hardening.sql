-- Reconciliação endurecida: data/origem/reserva nos lançamentos,
-- vínculo anti-reuso, evidência nos itens externos e âncoras datadas.
ALTER TABLE entries ADD COLUMN occurred_on TEXT;
ALTER TABLE entries ADD COLUMN origin TEXT;
ALTER TABLE entries ADD COLUMN reserve_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE entries ADD COLUMN reconciliation_external_id TEXT;
CREATE UNIQUE INDEX entries_reconciliation_external_id_unique
  ON entries (reconciliation_external_id);

ALTER TABLE reconciliation_items ADD COLUMN occurred_on TEXT;
ALTER TABLE reconciliation_items ADD COLUMN origin TEXT;
ALTER TABLE reconciliation_items ADD COLUMN matched_entry_ids TEXT;
ALTER TABLE reconciliation_items ADD COLUMN reserve_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reconciliation_items ADD COLUMN reason TEXT;

-- Âncoras passam a ser datadas e históricas: a vigente de um mês é a
-- mais recente. Âncoras antigas (sem data) valem a partir do dia 1 do mês.
CREATE TABLE balance_anchors_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,
  balance_cents INTEGER NOT NULL,
  anchored_on TEXT NOT NULL,
  UNIQUE (month, anchored_on)
);
INSERT INTO balance_anchors_new (month, balance_cents, anchored_on)
  SELECT month, balance_cents, month || '-01' FROM balance_anchors;
DROP TABLE balance_anchors;
ALTER TABLE balance_anchors_new RENAME TO balance_anchors;
