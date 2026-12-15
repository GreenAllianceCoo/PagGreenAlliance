# Manual de construcción en Blender

Resumen del manual de «finn-x-blender-mcp» (G01 y G10), ajustado a Green Alliance.

## Antes de empezar

- La API de Python cambia entre versiones. Revisa `bpy.app.version_string`. Hoy se usan Blender 4.5 (la Mac de Codex) y 5.3 (`pip install bpy` en la nube). Esta última abre los `.blend` de la 4.5.
- Con Blender MCP: haz llamadas pequeñas (escena, recursos, cada grupo de objetos). Nunca lances el render completo dentro de una llamada del conector, porque bloquea Blender y se corta. Lánzalo aparte (ver «Render»).
- Sin ventana: un script que arma toda la escena es más fácil de repetir y de versionar. Con `pip install bpy`, `import bpy` va antes de `import addon_utils`.

## Escena base

```python
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.render.resolution_x, s.render.resolution_y = 720, 1280     # o 1080x1920
s.render.fps = 30
s.frame_start, s.frame_end = 1, 180                           # segundos × 30
s.cycles.samples = 14
s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03
s.cycles.use_denoising = True
s.cycles.sample_clamp_indirect = 4                            # sin puntos blancos sueltos
s.render.use_persistent_data = True
s.view_settings.view_transform = 'Standard'                   # colores de marca exactos
s.render.image_settings.file_format = 'PNG'
```

Cuadros: 3 s = 90, 4 s = 120, 5 s = 150, 6 s = 180, 8 s = 240. Para vertical, compón la toma para el cuadro alto; no recortes una horizontal.

## Logos y archivos de la cooperativa

- Importa el SVG con `addon_utils.enable('io_curve_svg')` y `bpy.ops.import_curve.svg(...)`. Llega acostado en el plano XY y muy pequeño (unos 0,3 m): escálalo y gíralo 90° en X.
- **Trampa:** `green-alliance-isotipo.svg` recorta con viewBox, pero sus trazos traen la firma completa. Blender ignora el viewBox, así que borra los trazos de la firma (`curve.splines.remove`). `escudo_3d.py` ya lo hace.
- Cada color del SVG llega como un objeto curva. Para animar por partes, separa los trazos en objetos.
- Usa extrusión pequeña y bisel mínimo (`extrude`, `bevel_depth`) para que los laureles y la estrella no se empasten.
- Los logos de convenios (PNG) van como textura de imagen sobre un plano, sin estirar, recortando y conservando la proporción.

## Que parezca filmado

- **Fondo:** usa un fondo infinito (el piso sube en curva hasta la pared). No pongas un plano de piso más una pared, porque la línea del horizonte corta el cuadro. Dale un resplandor menta suave detrás del objeto (emisión baja con gradiente).
- **Luces:** clave cálida arriba a un lado, contraluz menta detrás y poco relleno. Limita la abertura de cada luz de área (`light.spread`) para que caiga en el objeto. Ojo: con menos abertura la misma potencia se concentra; baja la energía (en `escudo_3d.py`, clave 140 W con 35°).
- **Brillo que barre:** usa una luz de área larga y delgada que cruza el objeto. Escóndela de la cámara y de los reflejos (`visible_camera`, `visible_glossy`), o aparecerá como una mancha en el piso.
- **Bloom:** Cycles no lo trae. Desde Blender 5 el compositor es `scene.compositing_node_group`, no `scene.node_tree`; consúltalo antes de usarlo. Muchas veces basta un brillo suave en el montaje.
- **Vidrio:** en Cycles el vidrio da sombra casi negra. Mezcla el vidrio con Transparent usando «Is Shadow Ray» del nodo Light Path.
- **Textura:** el color plano se ve falso. Agrega un poco de ruido en la rugosidad del metal, el papel o el plástico.

## Textos y tarjetas en 3D

- Los textos importantes (titulares, URL, llamado) van en el montaje 2D, porque así quedan nítidos y fáciles de corregir. En 3D solo van textos que sean parte del objeto (el carné, la pantalla del celular).
- Si un texto 3D debe mirar a la cámara durante un giro, usa la restricción Copy Rotation o Track To de la cámara.
- Revisa el encuadre en el primer cuadro con el objeto armado, a la mitad y al final:

```python
from bpy_extras.object_utils import world_to_camera_view
for f in (inicio, mitad, fin):
    s.frame_set(f)
    for ob in objetos:
        for c in ob.bound_box:
            x, y, z = world_to_camera_view(s, s.camera, ob.matrix_world @ Vector(c))
            assert .04 < x < .96 and .04 < y < .96 and z > 0, (ob.name, f)
```

## Animación (a 30 fps)

| Movimiento | Cuadros | Nota |
|---|---|---|
| Entrada o salida de una pieza | 8 a 12 | la salida un poco más rápida |
| Rebote | pasarse 5–10 % | asentarse en 4 a 6 cuadros |
| Escalonado entre piezas | 3 a 15 | cada encaje con su sonido |
| Línea que se dibuja | 15 a 30 | |
| Texto quieto para leer | 30+ | que se pueda leer dos veces |

- Todo va en keyframes, para poder revisarlo en Blender. Desde la 5.0 las curvas están en un channelbag (`bpy_extras.anim_utils.action_get_channelbag_for_slot`), pero `keyframe_insert` funciona igual en todas las versiones.
- En la 4.0 se renombraron entradas del Principled: «Emission Color», «Transmission Weight», «Specular IOR Level». Léelas del nodo en vez de suponerlas.
- `use_nodes` en materiales y mundo avisa que desaparece en Blender 6; por ahora funciona.
- Un objeto que gira muestra la espalda: diseña las dos caras (el carné por detrás).
- La cámara usa un solo movimiento con intención (acercarse = «esto importa») y entra y sale suave.

## Revisar antes de mostrar

Revisa cada cuadro de prueba en este orden: composición (¿hay espacio para el texto abajo?), colores de marca, luz (¿se ve cada luz haciendo su trabajo?), acabado (sin puntos blancos ni manchas) y encuadre.

## Render

- Mide un cuadro y multiplícalo. En la nube (4 núcleos, sin GPU) el escudo a 720 px con 14 muestras tarda unos 12 s por cuadro, unos 36 min para 6 s. A 1080 px tarda unas cuatro veces más. Si no alcanza el tiempo, baja las muestras y deja que el denoiser lo cubra antes de bajar la resolución.
- Renderiza una secuencia de PNG. Si se corta, los cuadros hechos sirven y se puede seguir con `--frames A-B`.
- En la Mac, con la ventana de Blender abierta, lanza el render en otro proceso para que no se duerma: `caffeinate -i blender -b archivo.blend -o //cuadros/cuadro_#### -a`.
- Después de los primeros 3 o 4 cuadros, ábrelos. Si están mal, detén el render, corrige y empieza de nuevo.
- Solo da el render por terminado cuando exista el último cuadro y el MP4 abra.
