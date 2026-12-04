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

## 2026-12-04 · sesión principal
- Actividades: 4.33
- Estado: En curso
- Qué se hizo: arreglo de «Mi perfil»: reconoce a Ricardo, Breinner y Sebas aunque su nombre esté incompleto en la base (cargo y foto de Quiénes somos), muestra el nombre completo y deja que cada uno lo corrija (migración 20261205100000_perfil_equipo_nombre, probada en Postgres local).
- Bloqueos o trabajo nuevo: Sebas aplica la migración 20261205100000 y fusiona el PR.

## 2026-12-04 · sesión principal
- Actividades: P-plan-2 (exportar listas admin a Excel/CSV, función 2 del plan aprobado)
- Estado: En curso
- Qué se hizo: botones «Descargar Excel» y «CSV» en Asociados, Créditos, Afiliaciones y Referidos del admin (solo admin, con los filtros activos). Cada descarga queda en el Registro de cambios antes de entregarse (migración 20261205200000_registro_exportaciones, probada en Postgres local).
- Bloqueos o trabajo nuevo: Sebas aplica la migración 20261205200000 y fusiona el PR. Siguiente del plan: gráficas de tendencia en Resumen (cuando Sebas dé la señal).
