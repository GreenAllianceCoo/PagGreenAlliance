# Buzón del supervisor de avances

Cada agente `ga-*` agrega aquí un reporte al terminar una tarea importante. `ga-supervisor-avances` los pasa a `plan.json`, regenera `Avances_Green_Alliance.xlsx` y vacía este buzón (lo procesado queda en la hoja Bitácora).

Formato (copiar debajo de la línea, uno por tarea):

```
## AAAA-MM-DD · nombre-del-agente
- Actividades: 2.5, 2.6            (IDs de la hoja Plan; P-xx si es un pendiente suelto)
- Estado: Hecho | En curso | Bloqueado
- Qué se hizo: una o dos frases.
- Bloqueos o trabajo nuevo: qué falta, de quién, o «ninguno».
```


## 2026-12-11 · sesión principal
- Actividades: P-nuevo «Pago del mes por asociado»
- Estado: En curso
- Qué se hizo: botón «Pago del mes» en Admin (ficha del asociado y nueva sección «Pagos del mes»), cálculo 120.000 banco + 30 % cooperativa, fecha de entrega a 3 días hábiles con festivos de Colombia, tarjeta en /cuenta del asociado, Excel «pagos» con formato GA y registro de cambios. Migración 20261211000000_pagos_del_mes.sql.
- Bloqueos o trabajo nuevo: Sebas debe aplicar la migración en el SQL Editor de Supabase y confirmar si el 30 % va después del descuento del banco.
