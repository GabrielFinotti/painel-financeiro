-- Virada de mês segura: o pagamento registra de qual ocorrência ele veio.
-- origin_month é o mês em que a ocorrência venceu; origin_entry_id aponta
-- para o lançamento pendente avulso quitado, quando for o caso. Assim,
-- pagar uma conta atrasada quita só aquela ocorrência, sem marcar a
-- ocorrência nova do mês atual.
ALTER TABLE entries ADD COLUMN origin_month TEXT;
ALTER TABLE entries ADD COLUMN origin_entry_id INTEGER REFERENCES entries(id);
