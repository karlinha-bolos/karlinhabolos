-- Seed idempotente de sabores iniciais.
-- Execute após aplicar as migrações do Drizzle no banco karlinhabolos.
INSERT INTO flavors (id, name, active) VALUES
  ('10000000-0000-4000-8000-000000000001', 'Mesclado', 1),
  ('10000000-0000-4000-8000-000000000002', 'Abacaxi', 1),
  ('10000000-0000-4000-8000-000000000003', 'Laranja', 1),
  ('10000000-0000-4000-8000-000000000004', 'Goiabada', 1),
  ('10000000-0000-4000-8000-000000000005', 'Fubá', 1),
  ('10000000-0000-4000-8000-000000000006', 'Tradicional', 1),
  ('10000000-0000-4000-8000-000000000007', 'Formigueiro', 1)
ON DUPLICATE KEY UPDATE active = VALUES(active);
