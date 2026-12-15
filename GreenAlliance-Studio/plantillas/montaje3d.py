"""Montaje de tomas 3D de Blender: cuadros PNG + textos + sonido -> MP4 vertical 1080 x 1920.

    python montaje3d.py escudo --frames ../exportaciones/Blender/escudo-3d/cuadros --out ../exportaciones/Blender/escudo-3d/Escudo-3D.mp4
    python montaje3d.py escudo --frames ... --still 5 --out prueba.png

Los cuadros salen de la skill blender-green-alliance (scripts/escudo_3d.py). Pueden venir a
540, 720 o 1080 de ancho: se escalan a 1080 y los textos se dibujan encima a resolución final.
Los segundos de cada golpe de sonido son los mismos que usa la escena 3D (ENCAJE, BARRIDO).
"""
import argparse
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
import skia as sk

import reel
from reel import out, ease, paint, fit, label, wordmark, rect, SAMPLE
from ideas import Sound, heading, VERDE, MENTA, SITIO

FPS = 30

# ---------------------------------------------------------------- escudo que se arma

ENCAJE = (1.2, 1.65, 2.1, 2.5)
BARRIDO = (2.9, 3.7)
TITULO = 3.55


def escudo_textos(c, t):
    heading(c, t, ['Escudo y protección.'], TITULO, 99, 1270, 86, ['FFFFFF'])
    k = out(t, TITULO+.45, TITULO+1.05)
    if k > 0:
        fit(c, wordmark(), 540, 1400+30*(1-k), 640, alpha=k)
    k = out(t, TITULO+.8, TITULO+1.4)
    if k > 0:
        label(c, SITIO, 540, 1555+24*(1-k), 40, MENTA, 900, display=False, a=k)


def escudo_sonido(path, d):
    s = Sound(d, 11)
    s.pad([[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [50, 57, 62, 69]], 1.5, .04)
    for i, at in enumerate(ENCAJE):
        s.noise(at-.75, .75, .045, (400, 3000), (-1)**i*.35, True)
        s.wood(at, .9 if i < 3 else .6, [196, 220, 247, 330][i])
    s.pluck(ENCAJE[-1]+.02, 93, .06, .2, .4)
    a, b = BARRIDO
    s.noise(a, b-a, .07, (3000, 11000), 0, True)
    s.melody([(TITULO+.05, 74), (TITULO+.35, 78), (TITULO+.65, 81), (TITULO+1.05, 86)], .085)
    s.save(path)


PIEZAS = {'escudo': (escudo_textos, escudo_sonido)}

# ---------------------------------------------------------------- comunes


def cuadro(c, img, t, textos):
    c.clear(sk.ColorWHITE)
    c.drawImageRect(img, sk.Rect.MakeWH(1080, 1920), SAMPLE)
    # Sombra suave abajo para que el texto se lea sobre el piso.
    p = sk.Paint(Shader=sk.GradientShader.MakeLinear([(0, 1120), (0, 1920)], [sk.Color4f(0, 0, 0, 0).toColor(), sk.ColorSetARGB(120, 4, 20, 16)]))
    c.drawRect(sk.Rect.MakeWH(1080, 1920), p)
    textos(c, t)
    negro = 1-ease(t, 0, .35)
    if negro > 0:
        c.drawRect(sk.Rect.MakeWH(1080, 1920), paint('000000', negro))


def leer(path):
    return sk.Image.fromarray(np.array(Image.open(path).convert('RGBA')), sk.ColorType.kRGBA_8888_ColorType)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pieza', choices=sorted(PIEZAS))
    ap.add_argument('--frames', type=Path, required=True, help='carpeta con cuadro_0001.png, cuadro_0002.png…')
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--still', type=float, help='segundo a exportar como PNG')
    a = ap.parse_args()
    reel.configure(reel.STUDIO/'proyectos/beneficios.json')
    textos, sonido = PIEZAS[a.pieza]
    cuadros = sorted(a.frames.glob('cuadro_*.png'))
    if not cuadros:
        ap.error(f'No hay cuadros en {a.frames}')
    dest = a.out.resolve()
    if dest.exists():
        ap.error('Usa una ruta nueva para conservar la versión anterior.')
    dest.parent.mkdir(parents=True, exist_ok=True)
    surf = sk.Surface(1080, 1920)
    c = surf.getCanvas()
    if a.still is not None:
        cuadro(c, leer(cuadros[min(len(cuadros)-1, round(a.still*FPS))]), a.still, textos)
        surf.makeImageSnapshot().save(str(dest), sk.kPNG)
        return
    dur = len(cuadros)/FPS
    with TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = Path(tmp)
        sonido(tmp/'banda.wav', round(dur))
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1080x1920',
               '-r', str(FPS), '-i', 'pipe:0', '-i', str(tmp/'banda.wav'), '-c:a', 'aac', '-b:a', '256k', '-shortest',
               '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1',
               '-color_range', 'tv', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
               '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-movflags', '+faststart', str(tmp/'clip.mp4')]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
            for i, ruta in enumerate(cuadros):
                cuadro(c, leer(ruta), i/FPS, textos)
                proc.stdin.write(memoryview(surf.makeImageSnapshot().toarray(colorType=sk.ColorType.kRGBA_8888_ColorType)).cast('B'))
        if proc.returncode:
            raise SystemExit(proc.returncode)
        (tmp/'clip.mp4').rename(dest)
    print(dest)


if __name__ == '__main__':
    main()
