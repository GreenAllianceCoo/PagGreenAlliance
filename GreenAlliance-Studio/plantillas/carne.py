"""Un carné con escenario. Reel de convenios de 12 s en 1080 x 1920, tiempos en segundos.

Idea 07 de la lista de Codex: el carné de muestra se vuelve un pequeño escenario de papel
donde se levantan una maleta, un celular y un espejo dental, y luego todo vuelve al celular.
Carné con persona ficticia y sin QR. Reutiliza el estilo de reel.py.
"""
import argparse
from math import sin, cos, pi
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

import numpy as np
from scipy import signal
import skia as sk

import reel
from reel import (mix, ease, out, pop, paint, gradient, light, box, fit, transform, asset,
                  label, environment, sparkle, projection, membership_face, logo_tile, CW, CH, INK, WHITE)

DURATION = 12
VERDE, OSCURO, MENTA, NAVY = '1E6652', '14493A', '8FD6B5', '1A3C57'
ENTER, STAGE, OBJ, BACK, TAP = 1.3, 2.2, (3.2, 5.2, 7.2), 9.1, 10.75
OBJETOS = [  # categoría, convenio, x
    ('Viajes', 'locos-por-los-viajes', 235),
    ('Tecnología', 'amb-movil', 540),
    ('Odontología', 'dr-ribero', 845),
]

def heading(c, t, lines, start, finish, y, sz, colors):
    for j, line in enumerate(lines):
        k = out(t, start+.09*j, start+.09*j+.55)
        leave = ease(t, finish+.05*j, finish+.05*j+.3)
        if k <= 0 or leave >= 1:
            continue
        with transform(c, 540, y+j*sz*1.02):
            c.clipRect(sk.Rect.MakeLTRB(-535, -.9*sz, 535, .3*sz))
            label(c, line, 0, sz*(1.15*(1-k)-1.2*leave), sz, colors[j], 980)

def categories(c, t):
    # «Viajes. Tecnología. Odontología.» palabra por palabra, al ritmo de cada objeto.
    if t > BACK+.3:
        return
    leave = ease(t, BACK-.2, BACK+.2)
    for i, (word, _, _) in enumerate(OBJETOS):
        k = out(t, OBJ[i]-.1, OBJ[i]+.45)
        if k <= 0:
            continue
        with transform(c, 540, 250+i*104+30*(1-k)-40*leave):
            label(c, word+'.', 0, 0, 96, [VERDE, NAVY, VERDE][i], 900, a=k*(1-leave))

def card_pose(t):
    k = out(t, .25, ENTER)
    stage = ease(t, STAGE, STAGE+.9)*(1-ease(t, BACK+.3, BACK+1.1))
    home = ease(t, BACK+.55, BACK+1.35)
    x = mix(1500, 540, k)
    y = mix(1080, 1420, stage)
    yaw = 86*(1-k)+6*sin(1.7*t)*(1-stage)*(1-home)
    pitch = 48*stage+5*cos(1.3*t)*(1-stage)*(1-home)
    s = mix(.95, 1.05, stage)
    roll = -6*(1-k)
    # Al final el carné se guarda en la parte alta del celular.
    x, y, s, roll = mix(x, 540, home), mix(y, 925, home), mix(s, .6, home), mix(roll, 0, home)
    return x, y, s, roll, yaw*(1-home), pitch*(1-home)

def card(c, t):
    if t < .25:
        return
    x, y, s, roll, yaw, pitch = card_pose(t)
    with transform(c, x, y, s, roll):
        box(c, 0, 70, 790, 440, 60, paint('092F29', .26, blur=40))
        for z in (-15, -10, -5):
            with transform(c):
                c.concat(projection(CW, CH, yaw, pitch, z))
                box(c, 0, 0, CW, CH, 49, paint('06251F'))
        c.concat(projection(CW, CH, yaw, pitch))
        membership_face(c, 2.3+(t-1.2), True)

def stage_top(t):
    x, y, s, _, _, pitch = card_pose(t)
    return y-s*CH/2*cos(pitch*pi/180)*.9

def suitcase(c):
    box(c, 0, -92, 90, 60, 18, paint(NAVY, 1, 12))
    box(c, 0, 0, 250, 180, 30, gradient((-125, -90), (125, 90), ['A8E8C9', MENTA]))
    for x in (-62, 62):
        box(c, x, 0, 22, 180, 4, paint(VERDE))
    box(c, 0, 0, 250, 180, 30, paint(OSCURO, .25, 3))
    c.drawCircle(-90, 100, 14, paint(NAVY))
    c.drawCircle(90, 100, 14, paint(NAVY))

def phone(c):
    box(c, 0, 0, 150, 270, 30, gradient((0, -135), (0, 135), ['2A4F6C', NAVY]))
    box(c, 0, 0, 132, 250, 22, gradient((-60, -120), (60, 120), ['DDF8EA', MENTA]))
    box(c, 0, -110, 44, 10, 5, paint(NAVY))
    for i in range(3):
        box(c, 0, -50+i*48, 96, 30, 10, paint(WHITE, .8))

def mirror(c):
    with transform(c, 0, 0, 1, 12):
        box(c, 0, 70, 22, 200, 11, gradient((-11, 0), (11, 0), ['9FB4B0', 'F2F7F5', '7E9592']))
        c.drawCircle(0, -70, 72, gradient((-60, -130), (60, -10), ['F7FFFB', '8FA7A2', 'E6F2EE']))
        c.drawCircle(0, -70, 58, gradient((-40, -110), (40, -30), ['CFEFE2', '4E8F7B']))
        c.drawOval(sk.Rect.MakeXYWH(-36, -112, 30, 16), paint(WHITE, .7))

DIBUJOS = [suitcase, phone, mirror]

def objects(c, t):
    base = stage_top(t)
    for i, (word, slug, x) in enumerate(OBJETOS):
        k = pop(t, OBJ[i], OBJ[i]+.6)
        fold = ease(t, BACK-.15+.08*i, BACK+.35+.08*i)
        h = k*(1-fold)
        if h <= .01:
            continue
        sway = 3*sin(2.2*t+i)
        with transform(c, x, base, 1.25, sway):
            # Base de papel que se dobla como un libro de pop-up.
            c.drawOval(sk.Rect.MakeXYWH(-120, -16, 240, 32), paint('0A302C', .18*h, blur=10))
            c.save()
            c.scale(1, h)
            box(c, 0, -14, 200, 28, 8, paint(WHITE))
            with transform(c, 0, -150):
                DIBUJOS[i](c)
            c.restore()
            # Logo del aliado flotando encima del objeto.
            r = out(t, OBJ[i]+.35, OBJ[i]+.85)*(1-fold)
            if r > 0:
                with transform(c, 0, -370-10*sin(2*t+i), .78*r):
                    box(c, 0, 14, 246, 166, 36, paint('064131', .2, blur=14))
                    fit(c, logo_tile(slug), 0, 0, 264)
        if t < OBJ[i]+.7:
            sparkle(c, x+130, base-380, 30*pop(t, OBJ[i]+.1, OBJ[i]+.6), 1-ease(t, OBJ[i]+.4, OBJ[i]+.7))

def handset(c, t):
    p = out(t, BACK, BACK+.9)
    if p <= 0:
        return
    y = mix(2600, 1150, p)
    with transform(c, 540, y):
        box(c, 0, 50, 640, 1260, 110, paint('0F4730', .28, blur=45))
        box(c, 0, 0, 640, 1270, 104, gradient((-210, -640), (310, 620), ['F6F4EB', '344342', 'A8BBB8', '142726', 'CDDCD8', '475152']))
        box(c, 0, 0, 628, 1258, 100, paint('061414'))
        box(c, 0, 0, 596, 1226, 86, paint('F5F9F6'))
        box(c, 0, -566, 160, 44, 22, paint('020909'))
        label(c, 'Mi cuenta', -250, -440, 52, NAVY, 420, 0)
        # Accesos por categoría bajo el carné.
        for i, (word, slug, _) in enumerate(OBJETOS):
            a = out(t, BACK+.6+.1*i, BACK+1.1+.1*i)
            xx = -190+190*i
            box(c, xx, 130, 170, 150, 26, paint(WHITE))
            box(c, xx, 130, 170, 150, 26, paint('D7E7E0', 1, 1.5))
            fit(c, asset(f'convenios/logos/{slug}.png'), xx, 112, 120, 78, a)
            label(c, word, xx, 186, 24, NAVY, 150, display=False, a=a)
        # Botón del directorio, el gesto final.
        press = 1-.06*sin(pi*ease(t, TAP-.12, TAP+.12))
        glow = ease(t, BACK+1.2, BACK+1.6)
        with transform(c, 0, 340, press):
            box(c, 0, 10, 500, 110, 55, paint('08221A', .2*glow, blur=16))
            box(c, 0, 0, 506, 116, 58, gradient((-200, -50), (200, 50), [VERDE, OSCURO]))
            label(c, 'Ver directorio de convenios', 0, 12, 32, WHITE, 440, display=False, a=glow)
        if t > TAP:
            r = out(t, TAP, TAP+.6)
            c.drawCircle(150, 340, 30+90*r, paint(MENTA, .55*(1-r)))
            c.drawCircle(150, 340, 26, paint(WHITE, .7*(1-ease(t, TAP+.3, TAP+.7))))
        box(c, 0, 590, 200, 9, 5, paint('0C2320'))

def scene(t, w):
    s = sk.Surface(w, w*16//9)
    c = s.getCanvas()
    c.scale(w/1080, w/1080)
    fit(c, environment(False), 540, 960, 1080)
    reel.orbits(c, t, False)
    heading(c, t, ['¿Qué cabe en tu', 'carné digital?'], .2, OBJ[0]-.45, 330, 116, [NAVY, VERDE])
    categories(c, t)
    heading(c, t, ['Abre el directorio', 'y elige tu convenio.'], BACK+.3, 99, 250, 96, [NAVY, VERDE])
    k = ease(t, .8, 1.3)*(1-ease(t, STAGE-.2, STAGE+.2))
    if k > 0:
        label(c, 'Carné de muestra', 540, 1440, 30, '486458', 400, display=False, a=k)
    handset(c, t)
    card(c, t)
    if t < BACK+1.2:
        objects(c, t)
    return s

def sound(path):
    sr = 48000
    rng = np.random.default_rng(7)
    bus = np.zeros((sr*DURATION, 2))
    def add(t, wav, vol, pan=0):
        i = round(sr*t)
        n = min(len(wav), len(bus)-i)
        bus[i:i+n] += vol*wav[:n, None]*np.sqrt([1-pan, 1+pan])
    def u(sec):
        return np.arange(round(sr*sec))/sr
    def hz(n):
        return 440*2**((n-69)/12)
    def pluck(t, n, g, pan=0, d=.28):
        x = u(d*6)
        w = 2*pi*hz(n)*x
        add(t, (np.sin(w)+.25*np.sin(2.002*w)+.08*np.sin(3*w))*np.exp(-x/d)*(1-np.exp(-x*400)), g, pan)
    def air(t, length, g, band, pan=0, swell=False):
        x = u(length)
        hiss = signal.sosfilt(signal.butter(2, band, btype='bandpass', fs=sr, output='sos'), rng.normal(size=len(x)))
        env = np.sin(pi*(x/length)**1.6)**2 if swell else np.exp(-7*x/length)*(1-np.exp(-x*2000))
        add(t, hiss*env, g, pan)
    def kick(t, g=1):
        x = u(.35)
        add(t, np.sin(2*pi*(55*x+2*(1-np.exp(-45*x))))*(1-np.exp(-800*x))*np.exp(-x*17), .3*g)
    # La mayor a 100 pulsos por minuto: un compás cada 2,4 s.
    bar = 2.4
    for b, notes in enumerate([[57, 61, 64, 68], [54, 57, 61, 64], [50, 57, 62, 66], [52, 56, 59, 64], [57, 61, 64, 69]]):
        x = u(bar+.4)
        env = np.minimum(1, x/.2)*np.exp(-x*.5)*np.clip((bar+.4-x)/.4, 0, 1)
        for j, n in enumerate(notes):
            add(b*bar, env*np.sin(2*pi*hz(n)*x), .045, (j % 3-1)*.4)
        kick(b*bar)
        if b < 4:
            kick(b*bar+1.2, .7)
            for j in range(4):
                air(b*bar+.6*j+.3, .1, .04, (6000, 11000), (-1)**j*.3)
    for i, (at, n) in enumerate([(0, 76), (.6, 73), (1.2, 69), (2.4, 71), (3.0, 73), (3.6, 76), (4.8, 78), (5.4, 76),
                                 (6.0, 73), (7.2, 81), (7.8, 80), (8.4, 76), (9.6, 73), (10.2, 76), (10.8, 81)]):
        pluck(at, n, .11, (-1)**i*.2)
    air(.25, ENTER-.25, .06, (300, 2400), -.3, True)
    air(STAGE, .7, .05, (300, 2200), .2, True)
    for i, at in enumerate(OBJ):
        air(at, .14, .14, (700, 3800), [-.4, 0, .4][i])
        pluck(at+.05, [81, 85, 88][i], .08, [-.4, 0, .4][i], .18)
    air(BACK, .8, .06, (300, 2400), 0, True)
    air(TAP, .06, .2, (2000, 7000))
    pluck(TAP, 88, .1, .2, .3)
    x = u(DURATION)
    mixd = np.tanh(bus*2.4)*.9*np.clip((DURATION-x)/.7, 0, 1)[:, None]
    with wave.open(str(path), 'wb') as f:
        f.setparams((2, 2, sr, 0, 'NONE', ''))
        f.writeframes((mixd*32767).astype('<i2').tobytes())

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
