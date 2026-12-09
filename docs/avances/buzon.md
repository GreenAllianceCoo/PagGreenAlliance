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

## 2026-12-09 · sesión principal
- Actividades: gráficas de tendencia en el Resumen del admin (función 3 del plan aprobado)
- Estado: En curso
- Qué se hizo: dos gráficas de los últimos 12 meses en /admin (créditos: solicitado y desembolsado; afiliaciones: solicitudes recibidas y asociados nuevos), en HTML/CSS sin librería para Safari 14, con ayuda al pasar el mouse y tabla. Migración 20261209000000_tendencias_resumen (probada en Postgres local). La migración 20261205200000 (exportar) ya la aplicó Sebas y el PR 54 está fusionado.
- Bloqueos o trabajo nuevo: Sebas aplica la migración 20261209000000 y fusiona el PR. Trabajo nuevo pedido por Sebas: Excel con formato Green Alliance (logo, tabla con filtros y orden, institución y asesor en todas las listas).

## 2026-12-09 · sesión principal
- Actividades: Excel con formato Green Alliance (pedido de Sebas, en el mismo PR de las gráficas)
- Estado: En curso
- Qué se hizo: el Excel de las listas del admin lleva el logo, el título, quién y cuándo descargó y los filtros; los datos van como Tabla de Excel (ordenar, filtrar y buscar en cada columna), con títulos en verde de la marca. Créditos y Afiliaciones ahora traen Institución y Asesor. Todas las listas salen ordenadas por nombre (también el CSV).
- Bloqueos o trabajo nuevo: Sebas abre un Excel descargado en Microsoft Excel para confirmar, aplica la migración 20261209000000 y fusiona el PR.
