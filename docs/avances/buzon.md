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


## 2026-12-03 · sesión principal (hilo «Mejorar logos de convenios e íconos del admin»)
- Actividades: P-xx (pendiente suelto: logos de convenios e íconos del menú admin)
- Estado: Hecho (en PR, falta fusionar)
- Qué se hizo: los 8 logos de convenios en `public/convenios/logos/` quedaron sin fondo blanco (transparentes, se funden con el fondo de la página), recortados y con WebP + PNG para Mac antiguos; Motofest se reescaló ×4 con ESRGAN (UpscalerJS). Los 13 íconos del menú admin se rediseñaron según la función de cada pestaña (Convenios y Referidos ya no comparten ícono). Sebas aprobó el prototipo antes del cambio.
- Bloqueos o trabajo nuevo: pedir a Motofest un logo en mejor calidad (el original es de 246 px).
