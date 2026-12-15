# Green Alliance Motion Studio

El proyecto **Tu mundo de beneficios** produce un reel vertical de diez segundos. Los originales del escudo, el logotipo, el nombre de la cooperativa y los convenios se leen desde `../public`. Se puede trabajar sin conexión tras preparar las dependencias. No se usan cuentas, Supabase ni datos privados.

## Crear una versión

Desde la carpeta GreenAlliance-Studio de este equipo, ejecuta los comandos en la misma terminal. Elige un nombre de salida libre para conservar cada versión.

```sh
source .venv/bin/activate
cp -n proyectos/beneficios.json proyectos/campana.json
python plantillas/reel.py --config proyectos/campana.json --still 4.95 --out exportaciones/foto.png
python plantillas/reel.py --config proyectos/campana.json --size 360 --fps 30 --out exportaciones/prueba.mp4
python plantillas/reel.py --config proyectos/campana.json --out exportaciones/campana.mp4
python ../.agents/skills/motion-design-studio/scripts/audit.py exportaciones/campana.mp4 --size 1080x1920 --fps 60 --seconds 10 --audio yes
```

Edita los textos, la llamada, el dominio, los colores y el elenco en `proyectos/campana.json`. Las cinco claves de convenios deben tener una ficha de nombre y categoría y su PNG en `../public/convenios/logos/`. El nombre y las cifras parciales del carné son ficticios. La vista de Mi cuenta es ilustrativa. Comprueba los convenios de la campaña antes de publicar.

| Segundos | Escena | Funciones en plantillas/reel.py |
| --- | --- | --- |
| 0–2 | Escudo en relieve y titular | shield, orbits, title |
| 2–4 | Carné digital | membership, card_pose, card |
| 4–6 | Cinco marcas alrededor del carné | partners, logo_tile |
| 6–8 | Mi cuenta en el celular | device, phone_pose |
| 8–10 | Logo y afiliación | closing |

## Otros reels

- `plantillas/sobres.py`: «Dos sobres, dos procesos» (idea 05), 13 s a 30 fps. Explica que la afiliación y el crédito son trámites distintos. Desde `plantillas/`: `python sobres.py --out ../exportaciones/sobres.mp4`. Para una vista previa: `--still 6.8 --out ../exportaciones/sobres.png`.
- `plantillas/carne.py`: «Un carné con escenario» (idea 07), 12 s a 30 fps. El carné de muestra se vuelve escenario: maleta (Locos por los Viajes), celular (AMB Móvil) y espejo dental (Dr. Ribero), y cierra en Mi cuenta con el directorio. Desde `plantillas/`: `python carne.py --out ../exportaciones/carne.mp4`.
- `plantillas/ideas.py`: ideas 03 «El escudo que armamos» (7 s), 04 «La pregunta que borraste» (12 s), 06 «Después de enviar» (10 s) y 09 «El pase entre compañeros» (9 s). Desde `plantillas/`: `python ideas.py 04 --out ../exportaciones/chat.mp4`. El chat, el formulario y el código de referido son ficticios.
- `plantillas/montaje3d.py`: monta tomas 3D de Blender (cuadros PNG de la skill `blender-green-alliance`) con textos, firma y sonido. Hoy trae «El escudo se arma» (6 s): `python montaje3d.py escudo --frames ../exportaciones/Blender/escudo-3d/cuadros --out ../exportaciones/Blender/escudo-3d/Escudo-3D.mp4`. Los cuadros se generan con `.agents/skills/blender-green-alliance/scripts/escudo_3d.py` (Blender o `pip install bpy`).



El guion y las proyecciones se editan en `plantillas/reel.py`. La melodía, los acordes y los efectos se sintetizan en `plantillas/sonido.py`. Para video sin audio agrega `--mute` y comprueba con `--audio no`. Revisa la legibilidad en móvil, el encaje del escudo y del carné, el desplazamiento de la lista y el final de la música.

## Preparar otro equipo

Usa Python 3.12, FFmpeg con libx264 y AAC, y FFprobe en PATH. Conserva la estructura de carpetas del repositorio. Crea el entorno desde esta carpeta.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
ffmpeg -version
ffprobe -version
```

Las fuentes variables [Bricolage Grotesque](https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque) y [Manrope](https://github.com/google/fonts/tree/main/ofl/manrope) conservan sus licencias OFL en assets/tipografias. Los logos de terceros corresponden a sus marcas. El entorno y las exportaciones quedan fuera de Git.
