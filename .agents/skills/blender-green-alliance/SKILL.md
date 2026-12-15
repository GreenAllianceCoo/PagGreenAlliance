---
name: blender-green-alliance
description: Arma, renderiza y revisa tomas 3D en Blender para videos verticales de Green Alliance (escudo o logo en 3D, carné que gira, celular con pantalla, frase en 3D). Úsala cuando un reel necesite una toma 3D real; para animación 2D por código usa motion-design-studio.
---

# Blender para Green Alliance

Versión corta y adaptada de la skill «finn-x-blender-mcp». Conserva su manual de construcción y sus recetas de producto y marca, con las reglas de la cooperativa: video vertical, con sonido, colores exactos y archivos dentro de `GreenAlliance-Studio`.

Antes de la primera llamada a Blender lee [el manual](references/manual.md). Para elegir la toma lee [las recetas](references/recetas.md). La identidad visual (logos, colores, tipografías, tono, datos ficticios) es la misma de la skill `motion-design-studio`; respétala tal cual.

## Cómo se trabaja

1. **Ver qué hay.** Si Blender MCP está conectado en la Mac, construye por pasos pequeños desde ahí. Si no, escribe un script de Python y ejecútalo sin ventana: `blender -b -P script.py -- --out ...` en la Mac, o `python script.py` con `pip install bpy` en la nube. Antes, revisa la versión con `bpy.app.version_string`.
2. **Escribir el guion de la toma.** Hazlo antes de construir: qué se ve, en qué segundo pasa cada cosa, qué luces hay, cómo se mueve la cámara y cuál es el texto final. Pide el visto bueno si la toma es nueva.
3. **Construir en Blender.** Hazlo con los archivos reales del repositorio: `public/logos/...` para el escudo y `public/convenios/logos` para las marcas aliadas. Nunca redibujes un logo.
4. **Probar un cuadro antes de todo el render.** Renderiza un cuadro a 540 px, ábrelo y compáralo con el guion. Corre la revisión de encuadre (primer cuadro, mitad y final). Corrige y vuelve a probar.
5. **Renderizar la secuencia** de PNG (no un MP4), mide un cuadro y calcula el tiempo antes de empezar.
6. **Montar.** Los textos, el logo plano final, el sonido y la codificación se agregan en `GreenAlliance-Studio` (ver `plantillas/montaje3d.py`). Después corre `audit.py` de motion-design-studio.

## Reglas de la casa (Green Alliance)

- **Formato:** vertical 1080×1920 a 30 fps. El render 3D puede salir a 720×1280 y el montaje lo lleva a 1080 con el texto nítido. Las tomas duran de 4 a 8 s y terminan con al menos 1,5 s quietas para el texto o el corte.
- **Composición vertical:** el objeto va en el tercio superior o al centro. La franja de abajo queda libre para el texto. Nada importante en el 8 % de arriba ni en el 15 % de abajo, que las redes tapan con su interfaz.
- **Color de marca:** usa la vista «Standard», no AgX ni Filmic. Así los colores salen como en la página: verde #185e4e/#1e6652, navy #1d3b55/#1a3c57, menta #8fd6b5, fondo verde oscuro. Pasa los hex a lineal antes de ponerlos en el material.
- **Look:** nunca un objeto sobre negro. Usa fondo infinito iluminado, luz clave cálida, contraluz menta y poco relleno. Las luces van dirigidas (spread) para que iluminen el objeto y no la pared. El grano es mínimo y no hay brillo plano alrededor del logo.
- **Movimiento:** la cámara siempre se mueve despacio (acercamiento o deriva de pocos grados), con lente larga (70–100 mm) para que el escudo no se deforme. Los elementos entran uno por uno, con un pequeño rebote, nunca todos a la vez.
- **Sonido:** a diferencia de la skill original, los videos llevan sonido. Se sincroniza con los segundos del guion (cada encaje, golpe o barrido) en el montaje.
- **Datos:** usa personas, cédulas y códigos ficticios, y pantallas originales. No muestres números de WhatsApp hasta que Sebas confirme cuál es. Las condiciones comerciales salen solo del material aprobado.
- **Archivos:** guion, `.blend`, cuadros y MP4 van en `GreenAlliance-Studio/exportaciones/Blender/<toma>/`, que no se sube al repositorio. El script que construye la escena sí se versiona, para poder repetirla.

## Ejemplo listo: escudo que se arma

`scripts/escudo_3d.py` importa `public/logos/vector/green-alliance-isotipo.svg` y lo separa en escudo, curva, flecha y estrella. Las piezas encajan una por una, pasa una franja de luz y el escudo queda quieto. Desde la raíz de PagGreenAlliance:

```sh
# un cuadro de prueba (≈10 s en la nube)
python .agents/skills/blender-green-alliance/scripts/escudo_3d.py --out /tmp/prueba.png --still 150 --size 540 --samples 16
# secuencia completa + .blend editable (≈12 s por cuadro a 720 px en CPU)
python .agents/skills/blender-green-alliance/scripts/escudo_3d.py --out GreenAlliance-Studio/exportaciones/Blender/escudo-3d/cuadros --size 720 --samples 14 --blend
# montaje con texto, firma y sonido
cd GreenAlliance-Studio && .venv/bin/python plantillas/montaje3d.py escudo --frames exportaciones/Blender/escudo-3d/cuadros --out exportaciones/Blender/escudo-3d/Escudo-3D.mp4
```

En la Mac, con Blender instalado, cambia `python` por `blender -b -P <script> --`. Úsalo como plantilla para otras tomas: escena, luces, cámara, revisión de encuadre y render ya están resueltos.

## Qué se dejó fuera de la skill original

Se dejaron fuera Higgsfield (créditos pagos), 4K horizontal sin sonido, guardar en Descargas, las historias de Roblox, Minecraft y «Ricks Clips», el archivo de ganchos UGC y el código «§ K» con rutas rotas. Si alguna vez hace falta una de esas tomas (mapa, gráfica, línea de tiempo), pide la skill original y toma solo la receta.
