---
name: motion-design-studio
description: Dirige, anima, exporta y revisa reels, anuncios, revelados de marca 3D y demostraciones de interfaz para Green Alliance u otros productos. Úsala para video por código, tipografía cinética, adaptación de formato, sincronización sonora o revisión de un corte existente.
---

# Green Alliance Motion Studio

Lee [Dirección, animación y verificación](references/direccion.md) al planear un video, adaptar el formato o ajustar su sonido. Las rutas del ejemplo genérico de esa guía parten de la carpeta de esta skill. Conserva la duración, los textos y los elementos aprobados en cada revisión. Si solo piden un guion o una crítica, entrega esa parte.

## Identidad de Green Alliance

- Desde la raíz de PagGreenAlliance, revisa los originales en `public/logos/{vector,blanco,relieve}`. Respeta la proporción y el espacio del escudo y la firma. Para el cierre sobre verde, usa el logo blanco completo con el lema «Escudo y protección».
- Toma los colores de `app/globals.css`. Combina verde #1e6652, verde oscuro #14493a, navy #1a3c57, menta #8fd6b5 y blanco. Usa Bricolage Grotesque en titulares y Manrope en textos de apoyo. Hay copias locales con licencia en `GreenAlliance-Studio/assets/tipografias`.
- Escribe en español de Colombia, con tuteo y un llamado claro. Confirma la URL en README.md, los convenios en `lib/convenios.ts` y las condiciones comerciales con el material aprobado de la campaña. Vincula cada marca con su archivo en `public/convenios/logos`.
- Para el carné, consulta `components/ui/CarneVirtual.tsx`. En demos usa personas ficticias y datos enmascarados. Evita fotos de asociados, documentos, sesiones y QR de producción. Identifica las pantallas ilustrativas en la entrega. Respeta la diferencia entre solicitud enviada y aprobación.
- Para otras marcas, parte de sus propios activos y voz.

## Producir un reel para la cooperativa

Usa como punto de partida el proyecto editable `GreenAlliance-Studio/proyectos/beneficios.json` con `GreenAlliance-Studio/plantillas/reel.py` si el guion sigue el recorrido escudo, carné, convenios, celular y afiliación. Para otro tema o formato, modifica la composición y los tiempos en una copia. El ejemplo genérico de la tienda se conserva en `scripts/render.py`.

Ejemplo desde la raíz del repositorio, eligiendo nombres de salida libres y con FFmpeg y FFprobe en PATH.

```sh
source GreenAlliance-Studio/.venv/bin/activate
cd GreenAlliance-Studio
python plantillas/reel.py --config proyectos/beneficios.json --size 360 --fps 30 --out exportaciones/prueba-v2.mp4
python plantillas/reel.py --config proyectos/beneficios.json --out exportaciones/beneficios-v2.mp4
python ../.agents/skills/motion-design-studio/scripts/audit.py exportaciones/beneficios-v2.mp4 --size 1080x1920 --fps 60 --seconds 10 --audio yes
```

En otro equipo, consulta `GreenAlliance-Studio/README.md` para recrear el entorno. Revisa los cuadros de transición, la legibilidad en móvil, la mezcla y la tarjeta final. Entrega el MP4 y la ruta editable. Conserva los archivos de campaña fuera de la aplicación web salvo que se solicite integrarlos.
