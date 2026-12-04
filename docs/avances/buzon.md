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

## 2026-12-04 · sesión principal (animaciones)
- Actividades: P-animaciones (pendiente suelto, pedido de Sebas)
- Estado: En curso (PR abierto, falta que Sebas lo revise y lo fusione)
- Qué se hizo: sistema de movimiento común en todo el sitio: transiciones de 250 ms con la curva de la casa por defecto, animaciones de entrada/ventanas/hojas más pausadas (300–650 ms), aparición suave al hacer scroll en la landing y Quiénes somos, fundido al cambiar de página, desplegables con fundido, botones con leve hundido al presionar y tarjetas de convenio que se elevan al pasar el mouse. Respeta prefers-reduced-motion y funciona sin JavaScript.
- Bloqueos o trabajo nuevo: que Sebas lo pruebe en un Mac antiguo (Safari viejo) antes de fusionar.
