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

## 2026-12-03 · sesion-principal
- Actividades: P-xx (en Mac antiguos los videos no se reproducen bien)
- Estado: En curso
- Qué se hizo: los 9 MP4 ya eran H.264 + AAC con faststart (compatibles). La falla venía del CSS: la ventana del convenio usa max-h-[85dvh] y los videos aspect-ratio, que Safari < 15.4 / < 15 ignoran; la ventana se salía de la pantalla y el video vertical crecía al reproducirse, dejando los controles fuera de la vista. Videos con alto fijo (ventana 220/315 px, sedes 520 px con tope 75vh) y respaldo en vh para dvh en globals.css. En Chrome se ve igual. tsc, eslint y build ok.
- Bloqueos o trabajo nuevo: confirmar en el Mac antiguo.

## 2026-12-04 · sesion-principal
- Actividades: P-xx (editar y eliminar asesores desde el admin; «Quiénes somos» conectado a la base)
- Estado: En curso
- Qué se hizo: en /admin/asesores cada asesor o secretario tiene «Editar» (nombre, celular, descripción, foto y si sale en «Quiénes somos») y «Eliminar» (pasa sus clientes a otra persona o los deja sin asesor, lo desactiva y lo oculta; no borra la fila para no romper pagos ni historial; motivo obligatorio). «Embajadores» de /quienes-somos sale de la base (asesores activos y visibles). Migración 20261204000000_editar_eliminar_asesores probada en Postgres local con toda la cadena de migraciones. tsc, eslint y 1015 pruebas ok.
- Bloqueos o trabajo nuevo: Sebas debe aplicar la migración en el SQL Editor (hasta entonces «Quiénes somos» muestra la lista fija y Editar/Eliminar avisan que falta la actualización). Faltan textos y fotos reales de la Mesa Directiva.
