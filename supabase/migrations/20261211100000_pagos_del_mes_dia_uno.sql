-- ============================================================
-- Pago del mes: el día del registro cuenta como día 1 (decisión de Sebas,
-- 11-dic-2026). Viernes 11-dic-2026 (1), lunes 14 (2), martes 15 (3).
-- La fecha la calcula el servidor (lib/pagosMes.ts); aquí solo se amplía la
-- revisión: la entrega puede caer desde 2 días de calendario después del
-- aviso (lunes → miércoles) y hasta 14 (Semana Santa y puentes).
--
-- Requiere 20261211000000_pagos_del_mes. Idempotente.
-- PENDIENTE de aplicar en producción.
-- ============================================================

alter table public.pagos_mes drop constraint if exists pagos_mes_entrega_chk;
alter table public.pagos_mes
  add constraint pagos_mes_entrega_chk check (fecha_entrega between fecha_aviso + 2 and fecha_aviso + 14);

comment on table public.pagos_mes is
  'Pago del mes de cada asociado: valor recibido por el desprendible, descuento del banco y de la cooperativa, valor para el asociado y fecha de entrega (3.er día hábil contando el día del aviso como día 1). Solo el admin la lee y la escribe; el asociado ve lo suyo por mis_pagos_mes().';
