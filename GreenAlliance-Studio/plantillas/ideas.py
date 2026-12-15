"""Reels cortos de la lista de 15 ideas (03, 04, 06 y 09). 1080 x 1920, tiempos en segundos.

    python ideas.py 03 --out ../exportaciones/escudo.mp4
    python ideas.py 04 --still 6 --out ../exportaciones/chat.png

Pantallas ilustrativas: chats, formularios y códigos son ficticios.
Reutiliza el estilo y las funciones de reel.py.
"""
import argparse
from math import sin, cos, pi, radians
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

import numpy as np
from scipy import signal
import skia as sk

import reel
from reel import (mix, unit, ease, out, pop, paint, gradient, light, box, fit, transform, asset,
                  label, environment, sparkle, INK, WHITE)

VERDE, OSCURO, MENTA, NAVY = '1E6652', '14493A', '8FD6B5', '1A3C57'
SITIO = 'greenallianceco.com'
WHATSAPP = '311 724 1942'  # línea de la cooperativa, confirmada por Sebas (15-dic-2026)

# ---------------------------------------------------------------- utilidades

def heading(c, t, lines, start, finish, y, sz, colors):
    for j, line in enumerate(lines):
        k = out(t, start+.09*j, start+.09*j+.55)
        leave = ease(t, finish+.05*j, finish+.05*j+.3)
        if k <= 0 or leave >= 1:
            continue
        with transform(c, 540, y+j*sz*1.02):
            c.clipRect(sk.Rect.MakeLTRB(-535, -.9*sz, 535, .3*sz))
            label(c, line, 0, sz*(1.15*(1-k)-1.2*leave), sz, colors[j % len(colors)], 980)

def background(c, t, dark):
    fit(c, environment(dark), 540, 960, 1080)
    reel.orbits(c, t, dark)

def poly(c, pts, p):
    path = sk.Path()
    path.moveTo(*pts[0])
    for q in pts[1:]:
        path.lineTo(*q)
    path.close()
    c.drawPath(path, p)

def phone_frame(c, w=600, h=1180):
    box(c, 0, 50, w, h, 100, paint('0F4730', .26, blur=45))
    box(c, 0, 0, w+16, h+16, 104, gradient((-210, -600), (310, 600), ['F6F4EB', '344342', 'A8BBB8', '142726', 'CDDCD8', '475152']))
    box(c, 0, 0, w+4, h+4, 100, paint('061414'))
    box(c, 0, 0, w-28, h-28, 86, paint('F5F9F6'))
    box(c, 0, -h/2+46, 150, 42, 21, paint('020909'))
    box(c, 0, h/2-34, 190, 9, 5, paint('0C2320'))

def closing_logo(c, t, at, y, dark=False, w=360):
    k = out(t, at, at+.6)
    if k > 0:
        name = 'logos/blanco/green-alliance-logo-blanco-1200.png' if dark else 'logos/vector/green-alliance-logo-1200.png'
        fit(c, asset(name), 540, y+40*(1-k), w, alpha=k)

class Sound:
    def __init__(self, duration, seed):
        self.sr = 48000
        self.d = duration
        self.rng = np.random.default_rng(seed)
        self.bus = np.zeros((self.sr*duration, 2))
    def u(self, sec):
        return np.arange(round(self.sr*sec))/self.sr
    def add(self, t, wav, vol, pan=0):
        i = round(self.sr*t)
        n = min(len(wav), len(self.bus)-i)
        if n > 0:
            self.bus[i:i+n] += vol*wav[:n, None]*np.sqrt([1-pan, 1+pan])
    @staticmethod
    def hz(n):
        return 440*2**((n-69)/12)
    def pluck(self, t, n, g, pan=0, d=.28):
        x = self.u(d*6)
        w = 2*pi*self.hz(n)*x
        self.add(t, (np.sin(w)+.25*np.sin(2.002*w)+.08*np.sin(3*w))*np.exp(-x/d)*(1-np.exp(-x*400)), g, pan)
    def noise(self, t, length, g, band, pan=0, swell=False):
        x = self.u(length)
        hiss = signal.sosfilt(signal.butter(2, band, btype='bandpass', fs=self.sr, output='sos'), self.rng.normal(size=len(x)))
        env = np.sin(pi*(x/length)**1.6)**2 if swell else np.exp(-7*x/length)*(1-np.exp(-x*2000))
        self.add(t, hiss*env, g, pan)
    def wood(self, t, g=1, pitch=220):
        # Golpe de madera: modos inarmónicos muy cortos.
        x = self.u(.3)
        tone = sum(a*np.sin(2*pi*pitch*m*x)*np.exp(-x*dec) for m, a, dec in [(1, 1, 30), (2.76, .5, 45), (5.4, .25, 70)])
        self.add(t, tone*(1-np.exp(-x*3000)), .35*g)
        self.noise(t, .04, .12*g, (1500, 6000))
    def click(self, t, g=1, pan=0):
        self.noise(t, .025, .25*g, (2500, 9000), pan)
        self.pluck(t, 96, .03*g, pan, .02)
    def kick(self, t, g=1):
        x = self.u(.35)
        self.add(t, np.sin(2*pi*(55*x+2*(1-np.exp(-45*x))))*(1-np.exp(-800*x))*np.exp(-x*17), .3*g)
    def pad(self, chords, bar, g=.045):
        for b, notes in enumerate(chords):
            x = self.u(bar+.5)
            env = np.minimum(1, x/.25)*np.exp(-x*.4)*np.clip((bar+.5-x)/.5, 0, 1)
            for j, n in enumerate(notes):
                self.add(b*bar, env*np.sin(2*pi*self.hz(n)*x), g, (j % 3-1)*.4)
    def melody(self, notes, g=.1):
        for i, (at, n) in enumerate(notes):
            self.pluck(at, n, g, (-1)**i*.2)
    def save(self, path, drive=2.2):
        x = self.u(self.d)
        y = np.tanh(self.bus*drive)*.9*np.clip((self.d-x)/.6, 0, 1)[:, None]
        with wave.open(str(path), 'wb') as f:
            f.setparams((2, 2, self.sr, 0, 'NONE', ''))
            f.writeframes((y*32767).astype('<i2').tobytes())

# ---------------------------------------------------------------- 03 El escudo que armamos

KNOCKS = (1.6, 2.5, 3.4)

def shard_paths(n=7, r=560):
    # Cuñas alrededor del centro del escudo; cada una recorta una pieza.
    rng = np.random.default_rng(3)
    cuts = np.sort(rng.uniform(0, 2*pi, n))
    paths = []
    for i in range(n):
        a, b = cuts[i], cuts[(i+1) % n]+(2*pi if i == n-1 else 0)
        p = sk.Path()
        p.moveTo(0, 0)
        for k in range(9):
            ang = a+(b-a)*k/8
            p.lineTo(r*cos(ang), r*sin(ang))
        p.close()
        paths.append((p, (a+b)/2))
    return paths

SHARDS = shard_paths()

def escudo(c, t):
    background(c, t, True)
    heading(c, t, ['¿Qué se forma', 'cuando nos unimos?'], .2, 4.2, 330, 110, [WHITE, MENTA])
    img = asset('logos/relieve/green-alliance-isotipo-relieve-1024.png')
    cx, cy, size = 540, 1040, 560
    final = ease(t, 4.3, 5.0)
    s = 1-.15*final
    y = mix(cy, 820, final)
    if t > 3.3:
        light(c, 540, y, 520*ease(t, 3.4, 3.8)*(1-.4*final), '4EC697', .55-.25*ease(t, 4.2, 5.5))
    for i, (path, ang) in enumerate(SHARDS):
        land = KNOCKS[min(2, i*3//len(SHARDS))]
        start = land-.9
        k = out(t, start, land)
        if k <= 0:
            continue
        dist = 1300*(1-k)
        spin = 40*(1-k)*(1 if i % 2 else -1)
        with transform(c, cx+dist*cos(ang), y+dist*sin(ang)*1.2, s, spin):
            c.save()
            c.clipPath(path, doAntiAlias=True)
            fit(c, img, 0, 0, size, size)
            c.restore()
    if t > 3.4:
        sparkle(c, 540+170*s, y-200*s, 60*pop(t, 3.4, 3.9), 1-ease(t, 3.9, 4.3))
    k = out(t, 4.6, 5.2)
    if k > 0:
        fit(c, reel.wordmark(), 540, 1230+40*(1-k), 640, alpha=k)
    k = out(t, 5.0, 5.6)
    if k > 0:
        label(c, 'Escudo y protección.', 540, 1400+30*(1-k), 64, MENTA, 960, a=k)

def escudo_sound(path, d):
    s = Sound(d, 3)
    s.pad([[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [50, 57, 62, 69]], 1.8)
    for i, at in enumerate(KNOCKS):
        s.noise(at-.7, .7, .05, (300, 2200), (-1)**i*.3, True)
        s.wood(at, 1, [196, 220, 262][i])
    s.pluck(3.45, 86, .1, 0, .5)
    s.melody([(4.6, 74), (4.9, 78), (5.2, 81), (5.6, 86)], .09)
    s.save(path)

# ---------------------------------------------------------------- 04 La pregunta que borraste

PREGUNTA = '¿Cómo solicito mi afiliación?'
TECLEOS = [  # (texto, empieza, termina de escribir, empieza a borrar, termina de borrar)
    ('Tengo un reporte…', 1.0, 2.3, 2.8, 3.4),
    ('Tengo un repor', 3.8, 4.7, 5.1, 5.5),
    (PREGUNTA, 5.9, 7.4, None, None),
]
SEND, REPLY = 7.8, 8.6

def typed(t):
    for txt, a, b, c0, c1 in TECLEOS:
        if t < a:
            return '', False
        if t < b:
            return txt[:round(len(txt)*unit(t, a, b))], True
        if c0 is None or t < c0:
            return txt, True
        if t < c1:
            return txt[:round(len(txt)*(1-unit(t, c0, c1)))], True
    return '', False

def chat(c, t):
    background(c, t, False)
    heading(c, t, ['«Tengo un reporte…»'], .2, 3.6, 300, 100, [NAVY])
    heading(c, t, ['La pregunta que', 'sí puedes hacer.'], 3.9, 9.0, 260, 100, [NAVY, VERDE])
    heading(c, t, ['Escríbenos por privado.', 'Te orientamos.'], 9.3, 99, 260, 96, [NAVY, VERDE])
    p = out(t, 0, .9)
    with transform(c, 540, mix(2400, 1050, p)):
        phone_frame(c)
        # Encabezado del chat
        box(c, 0, -470, 572, 130, 0, paint('EAF4EF'))
        c.drawCircle(-210, -470, 44, paint(VERDE))
        fit(c, asset('logos/blanco/green-alliance-isotipo-blanco-512.png'), -210, -470, 56, 56)
        label(c, 'Green Alliance', -150, -478, 34, NAVY, 330, 0)
        label(c, 'Chat ilustrativo', -150, -440, 22, '486458', 330, 0, False)
        # Mensaje enviado
        if t > SEND:
            k = pop(t, SEND, SEND+.45)
            with transform(c, 250, -260, k):
                box(c, -170, 0, 380, 100, 30, paint(VERDE))
                label(c, PREGUNTA, -170, 10, 27, WHITE, 340, display=False)
        if t > REPLY:
            dots = t < REPLY+.8
            k = pop(t, REPLY, REPLY+.45)
            with transform(c, -250, -110, k):
                if dots:
                    box(c, 90, 0, 140, 80, 30, paint(WHITE))
                    for i in range(3):
                        c.drawCircle(50+i*40, 0, 9, paint('9DB5AB', .5+.5*sin(8*t-i)))
                else:
                    r = pop(t, REPLY+.8, REPLY+1.2)
                    with transform(c, 190, 30, r):
                        box(c, 0, 0, 400, 150, 30, paint(WHITE))
                        label(c, '¡Hola! Con gusto', -170, -18, 28, INK, 350, 0, False)
                        label(c, 'te orientamos por aquí.', -170, 22, 28, INK, 350, 0, False)
        # Campo de texto
        box(c, -40, 500, 440, 84, 42, paint(WHITE))
        box(c, -40, 500, 440, 84, 42, paint('D7E7E0', 1, 2))
        txt, active = typed(t)
        if t > SEND:
            txt, active = '', False
        if txt:
            label(c, txt, -240, 512, 28, INK, 380, 0, False)
        else:
            label(c, 'Escribe un mensaje', -240, 512, 28, '9DB5AB', 380, 0, False)
        if active and (t*2.2) % 1 < .6:
            blob, w = reel.type_run(txt or ' ', 28, False, -.014)
            x = -240+min(w, 380) if txt else -240
            c.drawLine(x+4, 488, x+4, 524, paint(VERDE, 1, 3))
        press = 1-.12*sin(pi*ease(t, SEND-.12, SEND+.12))
        with transform(c, 230, 500, press):
            c.drawCircle(0, 0, 42, paint(VERDE))
            poly(c, [(-14, -18), (20, 0), (-14, 18), (-6, 0)], paint(WHITE))
    closing_logo(c, t, 10.0, 1790, w=240)

def chat_sound(path, d):
    s = Sound(d, 4)
    s.pad([[52, 59, 64, 67], [48, 55, 60, 64], [45, 52, 57, 60], [47, 54, 59, 62], [52, 59, 64, 68]], 2.4)
    rng = np.random.default_rng(9)
    for txt, a, b, c0, c1 in TECLEOS:
        n = len(txt)
        for k in range(n):
            s.click(a+(b-a)*k/n+rng.uniform(-.01, .01), .45, rng.uniform(-.2, .2))
        if c0 is not None:
            for k in range(n):
                s.click(c0+(c1-c0)*k/n, .3, .1)
    s.noise(SEND, .25, .1, (500, 4000), .2)
    s.pluck(SEND, 81, .1, .3, .15)
    s.pluck(REPLY+.8, 76, .1, -.3, .2)
    s.pluck(REPLY+.95, 81, .1, -.3, .3)
    s.melody([(9.3, 76), (9.7, 79), (10.1, 83), (10.6, 88)], .09)
    s.save(path)

# ---------------------------------------------------------------- 06 Después de enviar

FOLD6, FLY, LANDS, CARD6 = 2.6, 3.6, 5.6, 6.6

def form_sheet(c, t):
    box(c, 0, 8, 520, 680, 30, paint('0A302C', .16, blur=20))
    box(c, 0, 0, 520, 680, 30, paint(WHITE))
    label(c, 'Solicitud de afiliación', -220, -270, 40, VERDE, 440, 0)
    for i, (lab, val) in enumerate([('Nombre', 'Persona de ejemplo'), ('Institución', 'Policía Nacional'), ('Correo', 'ejemplo@correo.com')]):
        y = -180+i*120
        label(c, lab, -220, y, 22, '486458', 300, 0, False)
        box(c, 0, y+40, 440, 60, 14, paint('EEF5F1'))
        label(c, val, -200, y+50, 25, INK, 380, 0, False)
    box(c, 0, 250, 440, 84, 42, gradient((-200, 0), (200, 0), [VERDE, OSCURO]))
    label(c, 'Enviar', 0, 262, 32, WHITE, 300, display=False)

def plane(c, k):
    # Avión de papel en dos tonos.
    poly(c, [(-130, 0), (150, -30), (-40, 30)], paint('E6F2EC', k))
    poly(c, [(-130, 0), (150, -30), (-30, -60)], paint(WHITE, k))
    poly(c, [(-40, 30), (150, -30), (-20, 10)], paint('BFD9CC', k))

def flight(t):
    u = ease(t, FLY, LANDS)
    x = 540+230*sin(pi*u)
    y = mix(1000, 1280, u)-420*sin(pi*u)
    ang = -20+60*u-30*cos(pi*u)
    return x, y, ang

def enviar(c, t):
    background(c, t, False)
    heading(c, t, ['¿Ya enviaste', 'el formulario?'], .2, 5.3, 300, 116, [NAVY, VERDE])
    heading(c, t, ['¿Tienes dudas?', 'Consulta con el equipo.'], 5.6, 99, 280, 100, [NAVY, VERDE])
    fold = ease(t, FOLD6, FOLD6+.8)
    if t < FOLD6+.8:
        k = out(t, .1, .9)
        press = 1-.04*sin(pi*ease(t, 2.1, 2.35))
        with transform(c, 540, mix(1500, 1000, k), (1-fold*.9)*press, -8*fold):
            c.save()
            c.scale(1, 1-fold*.6)
            form_sheet(c, t)
            c.restore()
    if t > FOLD6+.5:
        a = ease(t, FOLD6+.5, FOLD6+.8)
        x, y, ang = flight(t)
        s = 1.2 if t < LANDS else mix(1.2, .55, ease(t, LANDS, LANDS+.3))
        if t < LANDS+.35:
            with transform(c, x, y, s, ang):
                plane(c, a*(1-ease(t, LANDS+.15, LANDS+.35)))
            if t < LANDS:
                c.drawCircle(x-140*cos(radians(ang)), y-140*sin(radians(ang)), 6, paint(MENTA, .5))
    # Bandeja «Solicitud enviada»
    k = out(t, FLY+.6, FLY+1.3)
    if k > 0:
        bump = 18*sin(pi*ease(t, LANDS+.2, LANDS+.5))
        with transform(c, 540, mix(1900, 1360, k)+bump):
            box(c, 0, 30, 560, 150, 36, paint('0A302C', .18, blur=20))
            poly(c, [(-280, -40), (280, -40), (240, 70), (-240, 70)], paint(VERDE))
            box(c, 0, -40, 560, 20, 10, paint(OSCURO))
            label(c, 'Solicitud enviada', 0, 32, 42, WHITE, 460)
    # Tarjeta de contacto
    r = pop(t, CARD6, CARD6+.6)
    if r > 0:
        with transform(c, 540, 820, r):
            box(c, 0, 14, 640, 300, 40, paint('08221A', .18, blur=20))
            box(c, 0, 0, 660, 310, 40, paint(WHITE))
            c.drawCircle(-230, -50, 54, paint('25D366'))
            # Burbuja simple de mensaje
            box(c, -230, -56, 56, 40, 14, paint(WHITE))
            poly(c, [(-246, -38), (-236, -24), (-226, -38)], paint(WHITE))
            label(c, 'Escríbenos por WhatsApp', -150, -66, 30, '486458', 420, 0, False)
            label(c, WHATSAPP, -150, -14, 50, NAVY, 420, 0)
            box(c, 0, 92, 560, 3, 1, paint('E2EEE9'))
            label(c, SITIO, 0, 136, 32, VERDE, 560, display=False)
    closing_logo(c, t, 7.6, 1700, w=300)

def enviar_sound(path, d):
    s = Sound(d, 6)
    s.pad([[55, 62, 67, 71], [52, 59, 64, 67], [48, 55, 60, 64], [50, 57, 62, 66], [55, 62, 67, 71]], 2.0)
    s.click(2.22, 1)
    s.noise(FOLD6, .8, .14, (800, 5000), -.2)
    s.noise(FLY, LANDS-FLY, .07, (300, 2600), 0, True)
    s.noise(LANDS+.2, .15, .14, (500, 3000), .1)
    s.pluck(LANDS+.2, 79, .1, 0, .2)
    s.pluck(CARD6, 83, .09, .2, .25)
    s.melody([(.2, 74), (.8, 79), (1.4, 83), (6.6, 86), (7.6, 83), (8.0, 86), (8.4, 91)], .09)
    s.save(path)

# ---------------------------------------------------------------- 09 El pase entre compañeros

CODIGO = 'K7M2QX'  # ficticio, con el mismo alfabeto que los códigos reales
OUT9, ARRIVE9 = 3.0, 4.6

def mini_phone(c, title):
    box(c, 0, 30, 400, 780, 70, paint('0F4730', .24, blur=36))
    box(c, 0, 0, 412, 792, 72, gradient((-150, -400), (200, 400), ['F6F4EB', '344342', 'A8BBB8', '142726', 'CDDCD8']))
    box(c, 0, 0, 400, 780, 68, paint('061414'))
    box(c, 0, 0, 376, 756, 58, paint('F5F9F6'))
    box(c, 0, -352, 110, 30, 15, paint('020909'))
    label(c, title, -150, -270, 36, NAVY, 300, 0)

def token(c, a=1):
    box(c, 0, 10, 300, 110, 55, paint('08221A', .2*a, blur=14))
    box(c, 0, 0, 310, 116, 58, gradient((-150, -50), (150, 50), ['C8FFD6', MENTA]))
    label(c, CODIGO, 0, 16, 50, INK, 270, track=.08, a=a)

def pase(c, t):
    background(c, t, False)
    heading(c, t, ['¿Un compañero quiere', 'saber cómo afiliarse?'], .2, 5.4, 300, 96, [NAVY, VERDE])
    heading(c, t, ['Comparte tu código', 'por privado.'], 5.7, 99, 300, 110, [NAVY, VERDE])
    k = out(t, .3, 1.2)
    lx, rx, py = mix(-400, 290, k), mix(1480, 790, k), 1150
    with transform(c, lx, py, 1, -4):
        mini_phone(c, 'Mi cuenta')
        label(c, 'Tu código de referido', -150, -170, 24, '486458', 300, 0, False)
        if t < OUT9:
            with transform(c, 0, -60, .9):
                token(c)
        box(c, 0, 120, 320, 140, 24, paint('EAF4EF'))
        label(c, 'Invita a un compañero', 0, 130, 26, VERDE, 290, display=False)
    with transform(c, rx, py, 1, 4):
        mini_phone(c, 'Mensajes')
        label(c, 'Chat privado', -150, -230, 22, '486458', 300, 0, False)
        if t > ARRIVE9:
            r = pop(t, ARRIVE9, ARRIVE9+.45)
            with transform(c, 0, -40, r):
                box(c, 0, 0, 330, 220, 28, paint(VERDE))
                label(c, 'Te paso mi código:', 0, -50, 26, WHITE, 290, display=False)
                with transform(c, 0, 30, .8):
                    token(c)
        if t > ARRIVE9+.8:
            r = pop(t, ARRIVE9+.8, ARRIVE9+1.2)
            with transform(c, -30, 160, r):
                box(c, 0, 0, 250, 80, 24, paint(WHITE))
                label(c, '¡Gracias!', 0, 10, 28, INK, 220, display=False)
    # Ficha rodando de un celular al otro.
    if OUT9 <= t < ARRIVE9:
        u = ease(t, OUT9, ARRIVE9)
        x = mix(lx, rx, u)
        y = py-60-260*sin(pi*u)
        with transform(c, x, y, .9, 360*u):
            token(c)
    closing_logo(c, t, 6.6, 1720, w=300)

def pase_sound(path, d):
    s = Sound(d, 9)
    s.pad([[57, 64, 69, 73], [54, 61, 66, 69], [50, 57, 62, 66], [52, 59, 64, 68]], 2.4)
    for b in range(4):
        s.kick(b*2.4, .8)
    s.click(OUT9, 1.2, -.4)
    s.noise(OUT9, ARRIVE9-OUT9, .06, (400, 3000), 0, True)
    for i in range(6):
        s.noise(OUT9+.2+i*.22, .05, .05, (1500, 6000), -.4+.16*i)
    s.click(ARRIVE9, 1.2, .4)
    s.pluck(ARRIVE9, 83, .1, .4, .2)
    s.pluck(ARRIVE9+.8, 88, .08, .3, .2)
    s.melody([(.2, 76), (.8, 81), (1.4, 85), (5.7, 81), (6.3, 85), (6.9, 88)], .09)
    s.save(path)

# ---------------------------------------------------------------- salida

PIEZAS = {
    '03': (escudo, escudo_sound, 7),
    '04': (chat, chat_sound, 12),
    '06': (enviar, enviar_sound, 10),
    '09': (pase, pase_sound, 9),
}

def scene(fn, t, w):
    s = sk.Surface(w, w*16//9)
    c = s.getCanvas()
    c.scale(w/1080, w/1080)
    fn(c, t)
    return s

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pieza', choices=sorted(PIEZAS))
    ap.add_argument('--size', type=int, choices=[360, 540, 720, 1080], default=1080)
    ap.add_argument('--fps', type=int, choices=[24, 30, 60], default=30)
    ap.add_argument('--out', type=Path, required=True)
    ap.add_argument('--still', type=float)
    a = ap.parse_args()
    reel.configure(reel.STUDIO/'proyectos/beneficios.json')
    fn, snd, dur = PIEZAS[a.pieza]
    dest = a.out.resolve()
    if dest.exists():
        ap.error('Usa una ruta nueva para conservar la versión anterior.')
    dest.parent.mkdir(parents=True, exist_ok=True)
    w = a.size
    if a.still is not None:
        scene(fn, a.still, w).makeImageSnapshot().save(str(dest), sk.kPNG)
        return
    with TemporaryDirectory(dir=dest.parent) as tmp:
        tmp = Path(tmp)
        snd(tmp/'banda.wav', dur)
        cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{w}x{w*16//9}',
               '-r', str(a.fps), '-i', 'pipe:0', '-i', str(tmp/'banda.wav'), '-c:a', 'aac', '-b:a', '256k',
               '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1',
               '-color_range', 'tv', '-colorspace', 'bt709', '-color_trc', 'bt709', '-color_primaries', 'bt709',
               '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-movflags', '+faststart', str(tmp/'clip.mp4')]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
            for i in range(dur*a.fps):
                frame = scene(fn, i/a.fps, w).toarray(colorType=sk.ColorType.kRGBA_8888_ColorType)
                proc.stdin.write(memoryview(frame).cast('B'))
        if proc.returncode:
            raise SystemExit(proc.returncode)
        (tmp/'clip.mp4').rename(dest)
    print(dest)

if __name__ == '__main__':
    main()
