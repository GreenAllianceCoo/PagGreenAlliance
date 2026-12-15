"""Dos sobres, dos procesos. Reel de orientación de 13 s en 1080 x 1920, tiempos en segundos.

Idea 05 de la lista de Codex: afiliarse y pedir un crédito son trámites distintos.
Sin sellos de aprobación, sin datos de asociados. Reutiliza el estilo de reel.py.
"""
import argparse
from math import sin, pi
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

import numpy as np
from scipy import signal
import skia as sk

import reel
from reel import (mix, ease, out, pop, paint, gradient, light, box, fit, transform,
                  asset, label, environment, sparkle, INK, WHITE)

DURATION = 13
VERDE, OSCURO, MENTA, NAVY = '1E6652', '14493A', '8FD6B5', '1A3C57'
AZUL = '2B5C86'
# Momentos clave: compartidos por la imagen y el sonido.
LAND1, LAND2, OPEN, TAG, FOLD, LOGO = 1.15, 1.42, 3.55, 6.1, 9.75, 10.9
SITIO = 'greenallianceco.com/afiliacion'

TITULOS = [
    (['¿Afiliarme significa', 'que ya tengo crédito?'], .25, 2.95, 104),
    (['La solicitud de crédito', 'se estudia por separado.'], 3.25, 8.85, 88),
    (['Consulta los pasos', 'para afiliarte.'], 9.15, 99, 112),
]

def titles(c, t):
    for lines, start, finish, sz in TITULOS:
        for j, line in enumerate(lines):
            k = out(t, start+.09*j, start+.09*j+.55)
            leave = ease(t, finish+.05*j, finish+.05*j+.3)
            if k <= 0 or leave >= 1:
                continue
            y = 330+j*sz*1.02
            with transform(c, 540, y):
                c.clipRect(sk.Rect.MakeLTRB(-535, -.9*sz, 535, .3*sz))
                label(c, line, 0, sz*(1.15*(1-k)-1.2*leave), sz, [NAVY, VERDE][j], 980)

def shade(rgb, f):
    v = [int(rgb[i:i+2], 16) for i in (0, 2, 4)]
    return ''.join(f'{max(0, min(255, round(x*f))):02X}' for x in v)

def tri(c, pts, p):
    path = sk.Path()
    path.moveTo(*pts[0])
    for q in pts[1:]:
        path.lineTo(*q)
    path.close()
    c.drawPath(path, p)

W, H = 430, 290

def envelope(c, x, y, rot, color, name, flap, inner=None, a=1):
    """Sobre centrado en (x, y). flap va de 1 (cerrado) a -1 (abierto hacia arriba)."""
    with transform(c, x, y, 1, rot):
        box(c, 0, 22, W*.96, H*.9, 26, paint('0A302C', .18*a, blur=24))
        box(c, 0, 0, W, H, 22, paint(shade(color, .78), a))
        if flap < 0:
            tri(c, [(-W/2+6, -H/2), (W/2-6, -H/2), (0, -H/2-flap*H*.56)], paint(shade(color, .9), a))
        if inner:
            inner(c)
        tri(c, [(-W/2, H/2-4), (-W/2, -H/2+30), (0, 32)], paint(shade(color, 1.08), a))
        tri(c, [(W/2, H/2-4), (W/2, -H/2+30), (0, 32)], paint(shade(color, 1.08), a))
        c.save()
        clip = sk.Path()
        clip.addRoundRect(sk.Rect.MakeXYWH(-W/2, -H/2, W, H), 22, 22)
        c.clipPath(clip, doAntiAlias=True)
        tri(c, [(-W/2, H/2), (W/2, H/2), (0, 10)], paint(color, a))
        c.restore()
        if flap > 0:
            tri(c, [(-W/2+4, -H/2+2), (W/2-4, -H/2+2), (0, -H/2+flap*H*.6)], paint(shade(color, .92), a))
        label(c, name, 0, 98, 46, WHITE, W-60, a=a)

def form_card(c, t, k):
    """Hoja de afiliación ilustrativa que sale del sobre verde."""
    box(c, 0, 6, 356, 420, 24, paint('0A302C', .16, blur=16))
    box(c, 0, 0, 360, 420, 24, paint('FFFFFF'))
    label(c, 'Afiliación', -146, -138, 46, VERDE, 290, align=0)
    for i, (txt, at) in enumerate([('Formulario en línea', 4.3), ('Tus documentos', 4.65), ('Revisión del equipo', 5.0)]):
        r = out(t, at, at+.45)
        yy = -62+i*76
        c.drawCircle(-138, yy-12, 18*r, paint(MENTA))
        label(c, str(i+1), -138, yy-1, 25, OSCURO, 22, display=False, a=r)
        label(c, txt, -106+20*(1-r), yy-1, 32, INK, 262, align=0, display=False, a=r)
    box(c, 0, 168, 280, 12, 6, paint('E2EEE9'))

def tag(c, t):
    k = pop(t, TAG, TAG+.55)
    if k <= 0:
        return
    with transform(c, 790, 840+8*sin(2.4*t), k, -3):
        box(c, 0, 8, 330, 92, 46, paint('08221A', .2, blur=14))
        box(c, 0, 0, 336, 96, 48, gradient((-150, -40), (150, 40), ['C8FFD6', MENTA]))
        label(c, 'Estudio aparte', 0, 15, 42, INK, 290)

def divider(c, t):
    k = ease(t, TAG-.35, TAG+.3)*(1-ease(t, 8.8, 9.3))
    if k <= 0:
        return
    p = paint(NAVY, .35*k, 5)
    p.setPathEffect(sk.DashPathEffect.Make([14, 14], -t*40))
    c.drawLine(540, 900, 540, 900+400*k, p)

def scene(t, w):
    s = sk.Surface(w, w*16//9)
    c = s.getCanvas()
    c.scale(w/1080, w/1080)
    fit(c, environment(False), 540, 960, 1080)
    reel.orbits(c, t, False)
    titles(c, t)
    divider(c, t)
    leave = ease(t, 9.0, 9.7)
    # Caída de los sobres sobre la mesa.
    y1 = mix(-300, 1120, out(t, .35, LAND1)) + 26*sin(pi*ease(t, LAND1, LAND1+.32))*(t < LAND1+.32)
    y2 = mix(-300, 1120, out(t, .6, LAND2)) + 22*sin(pi*ease(t, LAND2, LAND2+.32))*(t < LAND2+.32)
    y1 += 900*leave
    y2 += 900*leave
    slide = 34*ease(t, TAG-.4, TAG+.3)
    flap = 1-2*ease(t, OPEN, OPEN+.5)
    rise = out(t, OPEN+.35, OPEN+1.1)
    card_y = mix(0, -260, rise)
    # La hoja sale con el sobre y luego queda sola al centro.
    def inner(cc):
        if rise > 0 and t < 9.0:
            with transform(cc, 0, card_y, .92):
                form_card(cc, t, rise)
    if t < 9.75:
        envelope(c, 290-slide, y1, mix(-7, -3, ease(t, .35, LAND1)), VERDE, 'Afiliación', flap, inner)
        envelope(c, 790+slide, y2, mix(9, 4, ease(t, .6, LAND2)), AZUL, 'Crédito', 1)
    if t < 9.2:
        tag(c, t)
    if t >= 9.0:
        k = out(t, 9.0, 9.8)
        cx, cy = mix(256, 540, k), mix(860, 960, k)
        sc = mix(.92, 1.25, k)
        fold = ease(t, FOLD, FOLD+.55)
        with transform(c, cx, cy, sc):
            form_card(c, t, 1)
            if fold > 0:
                # Pliegue: una solapa verde baja desde el borde inferior de la hoja.
                with transform(c, 0, 210):
                    c.save()
                    c.scale(1, fold)
                    box(c, 0, 72, 360, 144, 24, gradient((0, 0), (0, 140), [VERDE, OSCURO]))
                    c.restore()
                    if fold > .6:
                        a = ease(t, FOLD+.3, FOLD+.7)
                        label(c, 'Pasos para afiliarte', 0, 52, 28, MENTA, 320, display=False, a=a)
                        label(c, SITIO, 0, 102, 29, WHITE, 330, display=False, a=a)
        if t > FOLD+.6:
            sparkle(c, 540+185*1.25, 960-215*1.25, 26*pop(t, FOLD+.6, FOLD+1.1), ease(t, FOLD+.6, FOLD+.9))
    k = out(t, LOGO, LOGO+.6)
    if k > 0:
        fit(c, asset('logos/vector/green-alliance-logo-1200.png'), 540, 1660+40*(1-k), 340, alpha=k)
    return s

def sound(path):
    sr = 48000
    rng = np.random.default_rng(5)
    bus = np.zeros((sr*DURATION, 2))
    def add(t, wav, vol, pan=0):
        i = round(sr*t)
        n = min(len(wav), len(bus)-i)
        bus[i:i+n] += vol*wav[:n, None]*np.sqrt([1-pan, 1+pan])
    def u(sec):
        return np.arange(round(sr*sec))/sr
    def hz(n):
        return 440*2**((n-69)/12)
    def pluck(t, n, g, pan=0, d=.3):
        x = u(d*6)
        w = 2*pi*hz(n)*x
        add(t, (np.sin(w)+.2*np.sin(2.003*w))*np.exp(-x/d)*(1-np.exp(-x*400)), g, pan)
    def paper(t, length, g, band=(900, 5200), pan=0):
        x = u(length)
        hiss = signal.sosfilt(signal.butter(2, band, btype='bandpass', fs=sr, output='sos'), rng.normal(size=len(x)))
        crackle = 1+.8*(rng.random(len(x)) > .996)
        env = np.sin(pi*x/length)**.6*crackle
        add(t, hiss*env, g, pan)
    def thud(t, g):
        x = u(.25)
        add(t, np.sin(2*pi*(70*x+1.6*(1-np.exp(-40*x))))*np.exp(-x*22)*(1-np.exp(-600*x)), g)
    # Colchón suave en Sol mayor, cuatro acordes largos.
    for i, notes in enumerate([[55, 59, 62, 66], [52, 55, 59, 62], [48, 55, 60, 64], [50, 57, 62, 66]]):
        at = i*3.2
        x = u(3.7)
        env = np.minimum(1, x/.6)*np.clip((3.7-x)/1.0, 0, 1)
        for j, n in enumerate(notes):
            add(at, env*np.sin(2*pi*hz(n)*x)*(1+.3*np.sin(2*pi*.5*x)), .05, (j % 3-1)*.35)
    for at, n in [(0, 74), (.6, 71), (1.2, 79), (3.2, 78), (3.8, 74), (6.4, 76), (7.0, 72), (9.6, 74), (10.2, 79), (10.9, 83)]:
        pluck(at, n, .1, .2 if n % 2 else -.2)
    for at, pan in [(LAND1, -.35), (LAND2, .35)]:
        paper(at-.05, .22, .14, (500, 3000), pan)
        thud(at, .32)
    paper(OPEN, .5, .16, pan=-.3)
    for at in (4.3, 4.65, 5.0):
        pluck(at, 86, .05, -.2, .08)
    pluck(TAG, 81, .09, .35, .15)
    paper(FOLD, .45, .15)
    pluck(LOGO, 86, .08, 0, .4)
    x = u(DURATION)
    out_ = np.tanh(bus*1.5)*.9*np.clip((DURATION-x)/.8, 0, 1)[:, None]
    with wave.open(str(path), 'wb') as f:
        f.setparams((2, 2, sr, 0, 'NONE', ''))
        f.writeframes((out_*32767).astype('<i2').tobytes())

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--size', type=int, choices=[360, 540, 720, 1080], default=1080)
    ap.add_argument('--fps', type=int, choices=[24, 30, 60], default=30)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--still', type=float)
    a = ap.parse_args()
    reel.configure(reel.STUDIO/'proyectos/beneficios.json')
    dest = a.out.resolve()
    if dest.exists():
        ap.error('Usa una ruta nueva para conservar la versión anterior.')
    dest.parent.mkdir(parents=True, exist_ok=True)
    w = a.size
    if a.still is not None:
        scene(a.still, w).makeImageSnapshot().save(str(dest), sk.kPNG)
        return
    with TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = Path(tmp)
        sound(tmp/'banda.wav')
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{w*16//9}',
               '-r', str(a.fps), '-i', 'pipe:0', '-i', str(tmp/'banda.wav'), '-c:a', 'aac', '-b:a', '256k',
               '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1',
               '-color_range', 'tv', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
               '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-movflags', '+faststart', str(tmp/'clip.mp4')]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
            for i in range(DURATION*a.fps):
                frame = scene(i/a.fps, w).toarray(colorType=sk.ColorType.kRGBA_8888_ColorType)
                proc.stdin.write(memoryview(frame).cast('B'))
        if proc.returncode:
            raise SystemExit(proc.returncode)
        (tmp/'clip.mp4').rename(dest)
    print(dest)

if __name__ == '__main__':
    main()
