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
- Actividades: buscador Ctrl+K en el admin (función 4 del plan aprobado)
- Estado: En curso
- Qué se hizo: buscador con Ctrl+K / ⌘K (y lupa en celular) que encuentra secciones, asociados, solicitudes de afiliación, equipo y convenios por nombre o cédula, sin tildes; cédula enmascarada; la secretaría solo ve lo suyo. Migración 20261209100000_buscador_admin (probada en Postgres local). El PR 55 (gráficas + Excel) ya está fusionado.
- Bloqueos o trabajo nuevo: Sebas aplica la migración 20261209100000 y fusiona el PR. Siguiente del plan: carné instalable (PWA), cuando Sebas dé la señal.

## 2026-12-09 · sesión principal
- Actividades: buscador Ctrl+K (función 4) y carné instalable PWA (función 5 del plan aprobado)
- Estado: Hecho (Ctrl+K, PR 56 fusionado) · En curso (PWA, PR abierto)
- Qué se hizo: el carné se puede instalar en el teléfono (Android/Chrome con botón «Instalar carné», iPhone con pasos de Compartir → Agregar a inicio) y abre sin internet con la copia guardada (máx. 30 días), con aviso de cuándo se guardó. Respeta modo claro/oscuro. Al salir o al vencer la sesión se borra la copia. Service worker en JavaScript que entiende Safari 12–14; sin migración.
- Bloqueos o trabajo nuevo: Sebas revisa y fusiona el PR. Sebas aplica la migración 20261209100000 (buscador) si no lo hizo. Con esto el plan aprobado queda completo; en espera: respaldos, estado de cuenta PDF, ideas de diseño.
