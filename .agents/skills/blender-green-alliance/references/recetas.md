# Recetas de tomas 3D para Green Alliance

Adaptadas de «Product and brand shots» de finn-x-blender-mcp (logo, producto que gira, celular y frase cinética). Todas son verticales, a 30 fps y con sonido. Antes de construir, escribe el guion con los segundos de cada momento y prueba un cuadro.

## 1. El escudo se arma (hecha: `scripts/escudo_3d.py`)

**Para:** apertura o cierre de cualquier reel, cortinilla de marca, historia de aniversario.
**Duración:** 6 s (180 cuadros). El escudo queda quieto desde los 3,7 s.
**Guion:** las piezas del isotipo llegan desde distintas profundidades y encajan en este orden: escudo navy con laureles (1,2 s), curva (1,65 s), flecha (2,1 s) y estrella (2,5 s). Cada una se pasa un poco y se asienta, con un leve brillo menta mientras viaja. Todo el escudo gira de perfil a frente. Entre 2,9 y 3,7 s cruza una franja de luz. La cámara se acerca despacio con lente de 70 mm. En el montaje, abajo, aparecen «Escudo y protección.», la firma y greenallianceco.com.
**Errores ya cometidos:**
- Con la vista AgX el navy se ve gris; usa Standard.
- El SVG del isotipo trae la firma completa escondida.
- Las luces con poca abertura y mucha potencia queman los colores (el navy se vuelve celeste).
- Con piso y pared separados, el horizonte queda en la mitad del cuadro.
- La luz de barrido se reflejó en el piso como una mancha.
**Sonido:** un golpe de madera por cada encaje, un aire que sube antes de cada pieza y un brillo agudo con la franja.

## 2. El carné gira

**Para:** ideas 07 y 11, «tu carné en el celular», renovación.
**Necesita:** el diseño de `components/ui/CarneVirtual.tsx` hecho textura por las dos caras, con una persona ficticia («Daniela Ríos») y datos enmascarados.
**Duración:** 5 s (150 cuadros).
**Guion:** el carné entra de canto, gira 180° mostrando el frente y queda levemente inclinado (8–12°). Una franja de luz cruza el holograma o el escudo impreso. Sombra de contacto suave en el piso.
**Errores a evitar:**
- La espalda en blanco: diseña el reverso.
- El texto ilegible por la inclinación: el carné ocupa al menos el 70 % del ancho al final.
- Los reflejos tapan los datos: rugosidad media en el frente.
- La lente angular deforma el carné: usa 85–100 mm.

## 3. Celular con la app

**Para:** ideas 04, 09 y 12, demostraciones de «Mi cuenta», «Pago del mes» o directorio de convenios.
**Necesita:** las pantallas como imágenes (capturas de la app con datos ficticios o maquetas de motion-design-studio) o un video de pantalla a 30 fps.
**Duración:** 5–6 s.
**Guion:** un celular genérico (sin marca ni botones de un modelo real) flota inclinado unos grados. La pantalla se enciende y los elementos aparecen de a uno, cada uno con un clic. La cámara se acerca hasta que la pantalla llena la mitad del cuadro. La pantalla es la luz más fuerte, con contraluz menta en el borde.
**Errores a evitar:**
- Copiar el diseño de un teléfono o una app real.
- La pantalla quemada en blanco: emisión entre 1 y 2.
- Un video de 24 fps en una escena de 30 fps corre rápido; conviértelo antes.
- Las letras pequeñas parpadean con el movimiento: agranda la interfaz.
- Indica en la entrega que las pantallas son ilustrativas.

## 4. Frase en 3D

**Para:** ganchos de 2 a 3 palabras al inicio de un reel («¿Te toca turno?», «Tu crédito, aparte»).
**Duración:** 4–5 s para unas seis palabras.
**Guion:** las palabras caen una por una con un pequeño rebote sobre el piso verde oscuro. Usa Bricolage Grotesque (`GreenAlliance-Studio/assets/tipografias`, carga el TTF con `bpy.data.fonts.load`). Solo una palabra va en menta o dorado. Todo queda quieto durante 1,5 s.
**Errores a evitar:**
- Los cortes de línea que separan una frase: decide los cortes en el guion.
- La profundidad de campo que borra media frase: deja todo nítido.
- El texto pegado al borde: deja margen del 10 % a cada lado.
- Poner más de una palabra destacada.

## 5. Convenio en vitrina (para las ideas 10–14, cuando se confirmen los convenios)

**Para:** presentar una marca aliada.
**Necesita:** el logo del convenio en `public/convenios/logos` y la condición aprobada.
**Guion:** una placa con el logo del convenio gira despacio sobre un pedestal. Alrededor flotan dos o tres objetos sencillos del rubro, a distintas profundidades: maleta (viajes), muela (odontología), celular (telefonía). Al final aparece el escudo de Green Alliance a un lado.
**Errores a evitar:**
- Redibujar o recolorear el logo del aliado.
- Inventar descuentos.
- Que los objetos tapen el logo en algún cuadro: revisa el encuadre.

## Tomas de la skill original que quedaron fuera

Hay recetas de mapas con ruta, barras, líneas de tiempo, multitudes, comparaciones, vista explotada, tercio inferior con transparencia y escritorio con expediente. Sirven para otro tipo de piezas. Si hacen falta, saca la receta de la skill original y adáptala con estas mismas reglas.
