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
- Actividades: P-perfil-equipo (nuevo)
- Estado: En curso
- Qué se hizo: «Mi perfil» para admins, secretaría (/admin/perfil) y asesores (/asesor/perfil): carné del equipo, foto con el editor de recorte en círculo, celular y «Sobre mí». Foto por defecto: la de Quiénes somos (directivos) o la que el asesor ya tiene en la base. Cada quien edita solo lo suyo (RPC editar_mi_perfil). PR abierto.
- Bloqueos o trabajo nuevo: Sebas debe aplicar la migración 20261205000000_perfil_equipo en el SQL Editor y fusionar el PR.
