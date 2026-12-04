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
