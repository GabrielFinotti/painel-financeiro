-- Prioridade de pagamento: compromisso essencial (morar, trabalhar ou
-- manter proteção ativa) é ordenado antes dos demais quando o saldo não
-- cobre todas as pendências. Padrão desligado; vencidas vêm antes de tudo.
ALTER TABLE commitments ADD COLUMN essential INTEGER NOT NULL DEFAULT 0;
