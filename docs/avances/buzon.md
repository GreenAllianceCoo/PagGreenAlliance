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

## 2026-12-04 · sesion-principal
- Actividades: 6.45 (programa de referidos: código en la ficha del asociado del admin)
- Estado: En curso
- Qué se hizo: pedido de Sebas («en la parte de los asociados no aparece el código de referido»). En /admin/asociados/[id] no había nada del programa y el código solo se creaba cuando el asociado abría /cuenta. Nueva migración 20261204100000 (sin aplicar): admin_referido_de_asociado() crea el código si falta y devuelve código, quién lo refirió, válidos, en proceso y estado del bono; solo admins. Cuadro «Código de referido» en la ficha, con enlace a sus referidos. pgTAP 40 29/29, unitarias 1015/1015, tsc y eslint ok.
- Bloqueos o trabajo nuevo: aplicar la migración 20261204100000 en el SQL Editor y fusionar el PR.

## 2026-12-04 · sesion-principal
- Actividades: P-nuevo (modo oscuro del sitio y botón «Afíliate» principal)
- Estado: En curso
- Qué se hizo: pedido de Sebas. Modo oscuro en todo el sitio (landing, Quiénes somos, afiliación, ingreso, /cuenta, /asesor, convenio) con botón sol/luna en el encabezado; sigue la preferencia del sistema y recuerda la elección (lib/tema.ts, script en <head>, Safari 12+). Solo cambian variables CSS; `bg-white` de superficies pasó a `bg-ga-superficie`. En el encabezado «Afíliate» es ahora el botón verde principal e «Ingresar» secundario (en celular va en el menú). Unitarias 1015/1015, tsc ok.
- Bloqueos o trabajo nuevo: revisar las capturas y fusionar el PR. El panel /admin ya era oscuro y no cambia.

## 2026-12-04 · sesion-principal
- Actividades: P-nuevo (registro de cambios más completo; función 1 del plan aprobado por Sebas a partir de los repos de referencia)
- Estado: En curso
- Qué se hizo: migración 20261204200000 (sin aplicar): tabla registro_cambios (solo la lee un admin; nadie la edita ni la borra, ni service_role) y disparador genérico registrar_cambio() en convenios, convenio_cuentas, grados_credito, grados, configuracion_plataforma, configuracion_referidos, avisos generales y cambios de códigos de referido; guarda quién, cuándo y solo los campos que cambiaron (antes y después). Página /admin/registro con filtros por sección, persona y fechas, enlazada desde Historial. pgTAP 41 24/24 (el resto de la suite falla igual que en main), unitarias 1035/1035, tsc y eslint ok.
- Bloqueos o trabajo nuevo: aplicar la migración 20261204200000 en el SQL Editor y fusionar el PR. Siguen en el plan: exportar a Excel/CSV, gráficas del Resumen, buscador Ctrl+K y carné instalable (PWA).
