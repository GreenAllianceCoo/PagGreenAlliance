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

## 2026-12-13 · sesión principal
- Actividades: P-suelto (app del asociado en iPhone abría la cuenta de otra persona)
- Estado: En curso (PR abierto, falta fusionar)
- Qué se hizo: las copias sin internet de la app (public/sw.js v4) quedan ligadas a quien tiene la sesión (cabecera x-ga-usuario con huella del id desde proxy.ts); si entra otra persona se borra todo lo de la anterior, y el carné se vuelve a guardar para quien entró.
- Bloqueos o trabajo nuevo: Sebas debe fusionar el PR; no hay SQL.

## 2026-12-15 · sesión principal
- Actividades: P-suelto (el asociado cambia su cuenta bancaria desde /cuenta/perfil)
- Estado: En curso (PR abierto, falta fusionar y aplicar SQL)
- Qué se hizo: «Mis datos» muestra la cuenta (solo últimos 4 dígitos) y «Cambiar cuenta» abre el formulario en cascada de la afiliación. La RPC cambiar_mi_cuenta_nomina solo cambia la cuenta propia, guarda antes/después en el historial («Cambios») y crea la alerta «Cambió su cuenta bancaria» en /admin/alertas + correo a los admins.
- Bloqueos o trabajo nuevo: Sebas debe correr 20261215000000_cambiar_cuenta_bancaria.sql en el SQL Editor y fusionar el PR.
