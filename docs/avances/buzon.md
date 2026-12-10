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

## 2026-12-10 · sesión principal
- Actividades: 5.26 (Hecho: PR 57 ya fusionado) y nueva «App instalable del asociado (PWA de toda la cuenta)», peso 3, depende de 5.26
- Estado: 5.26 Hecho; la nueva En curso (PR abierto, Sebas revisa y fusiona)
- Qué se hizo: toda la cuenta del asociado (/cuenta) se instala como app con el escudo de Green Alliance, abre en /cuenta a pantalla completa y sin internet muestra la última copia de cada pantalla consultada (hasta 30 días) con una franja «Sin internet»; el carné se guarda en segundo plano; las copias se borran al salir o si la sesión vence; nunca se guarda /admin, /asesor ni /convenio. Sin migración.
- Bloqueos o trabajo nuevo: siguiente paso posible, notificaciones (en iPhone solo con la app instalada, iOS 16.4+).
