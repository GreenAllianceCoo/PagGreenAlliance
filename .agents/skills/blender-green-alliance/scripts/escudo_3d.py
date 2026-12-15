"""Revelado 3D vertical del escudo de Green Alliance, hecho con Blender (Cycles).

Las piezas del isotipo (escudo navy con laureles, curva, flecha y estrella verdes)
llegan desde distintas profundidades, encajan con un pequeño rebote, pasa una franja de luz
y el escudo queda quieto para el cierre. Solo genera la imagen; los textos y el sonido se
agregan después con GreenAlliance-Studio/plantillas/montaje3d.py.

Desde la raíz de PagGreenAlliance, con Blender instalado o con `pip install bpy`:

    blender -b -P .agents/skills/blender-green-alliance/scripts/escudo_3d.py -- --out RUTA
    python .agents/skills/blender-green-alliance/scripts/escudo_3d.py --out RUTA

Opciones: --size 540|720|1080 (ancho; alto 16:9 vertical), --samples N, --frames A-B,
--still N (un solo cuadro en RUTA.png), --blend (guarda también la escena editable).
"""
import argparse
import math
import sys
from pathlib import Path

import bpy  # va primero: con `pip install bpy` habilita addon_utils
import addon_utils
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

RAIZ = Path.cwd()
SVG = RAIZ/'public/logos/vector/green-alliance-isotipo.svg'
FPS = 30
DURACION = 6                       # segundos; el escudo queda quieto desde ~3.7 s
ENCAJE = (1.2, 1.65, 2.1, 2.5)     # segundos en que encaja cada pieza (montaje3d.py usa los mismos)
BARRIDO = (2.9, 3.7)               # franja de luz sobre el escudo

# Colores de marca (sRGB). Con la vista «Standard» salen como en la página.
NAVY, VERDE, VERDE2 = '1d3b55', '185e4e', '256c58'
FONDO, PISO, MENTA = '0f3329', '0b261f', '8fd6b5'


def lineal(hexa, a=1.0):
    def c(v):
        v /= 255
        return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
    return (*(c(int(hexa[i:i+2], 16)) for i in (0, 2, 4)), a)


def argumentos():
    argv = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--out', type=Path, required=True, help='carpeta de cuadros (o archivo .png con --still)')
    ap.add_argument('--size', type=int, choices=[540, 720, 1080], default=1080)
    ap.add_argument('--samples', type=int, default=24)
    ap.add_argument('--frames', default=None, help='rango, por ejemplo 1-30')
    ap.add_argument('--still', type=int, default=None)
    ap.add_argument('--blend', action='store_true')
    return ap.parse_args(argv)


def material(nombre, hexa, rugosidad=.38, metal=.15, emision=None, fuerza=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lineal(hexa)
    p.inputs['Roughness'].default_value = rugosidad
    p.inputs['Metallic'].default_value = metal
    if emision:
        p.inputs['Emission Color'].default_value = lineal(emision)
        p.inputs['Emission Strength'].default_value = fuerza
    return m


def escena(a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.cycles.samples = a.samples
    s.cycles.use_adaptive_sampling = True
    s.cycles.adaptive_threshold = .03
    s.cycles.use_denoising = True
    s.cycles.sample_clamp_indirect = 4
    s.cycles.max_bounces = 6
    s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = a.size, a.size*16//9
    s.render.fps = FPS
    s.frame_start, s.frame_end = 1, DURACION*FPS
    s.view_settings.view_transform = 'Standard'   # los colores de marca no se corren
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    return s


def mundo():
    w = bpy.data.worlds.new('Fondo')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = lineal(FONDO)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .1


def decorado():
    # Fondo infinito (piso que sube en curva hasta la pared): nunca un objeto sobre negro
    # y sin la línea del horizonte cortando el cuadro.
    perfil = [(y, -2.25) for y in range(-30, 2)]
    perfil += [(1+4*math.sin(a/16*math.pi/2), 1.75-4*math.cos(a/16*math.pi/2)) for a in range(1, 17)]
    perfil += [(5, z) for z in range(3, 30)]
    verts = [(x, y, z) for (y, z) in perfil for x in (-25, 25)]
    caras = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(perfil)-1)]
    malla = bpy.data.meshes.new('Fondo')
    malla.from_pydata(verts, [], caras)
    malla.shade_smooth()
    pared = bpy.data.objects.new('Fondo', malla)
    bpy.context.scene.collection.objects.link(pared)
    m = bpy.data.materials.new('Pared')
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = lineal(FONDO)
    p.inputs['Roughness'].default_value = .8
    p.inputs['Specular IOR Level'].default_value = .2
    # Resplandor menta suave detrás del escudo, más fuerte al centro.
    tc = n.new('ShaderNodeTexCoord')
    grad = n.new('ShaderNodeTexGradient')
    grad.gradient_type = 'SPHERICAL'
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (.09, .09, .11)
    mp.inputs['Location'].default_value = (0, -.45, -.04)   # centro del brillo: (0, 5, .4) en la pared
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = .9
    ramp.color_ramp.elements[1].color = lineal(MENTA)
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    l.new(mp.outputs['Vector'], grad.inputs['Vector'])
    l.new(grad.outputs['Fac'], ramp.inputs['Fac'])
    l.new(ramp.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = .14
    pared.data.materials.append(m)


def logo():
    """Importa el isotipo y lo separa en escudo, curva, flecha y estrella.

    Ojo: green-alliance-isotipo.svg recorta el escudo con viewBox, pero sus trazos traen
    también la firma completa. El importador de Blender ignora el viewBox, así que aquí se
    borran los trazos de la firma (los que quedan debajo del escudo).
    """
    addon_utils.enable('io_curve_svg', default_set=True)
    antes = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=str(SVG))
    importados = [o for o in bpy.data.objects if o not in antes]

    def centro_y(sp):
        return sum(p.co.y for p in sp.bezier_points)/len(sp.bezier_points)

    def color(o):
        base = o.data.materials[0].diffuse_color[:3]
        return min((NAVY, VERDE, VERDE2), key=lambda h: sum((x-y)**2 for x, y in zip(base, lineal(h)[:3])))

    # Límite entre escudo y firma, medido en las coordenadas del importador (ver docstring).
    LIMITE = .04
    piezas = {}
    for o in importados:
        for sp in [sp for sp in o.data.splines if centro_y(sp) < LIMITE]:
            o.data.splines.remove(sp)
        if not o.data.splines:
            bpy.data.objects.remove(o)
            continue
        if color(o) == NAVY:
            piezas['Escudo'] = o
            continue
        # El verde trae tres trazos: curva (abajo), flecha y estrella (arriba). Uno por objeto.
        orden = sorted(range(len(o.data.splines)), key=lambda k: centro_y(o.data.splines[k]))
        for nombre, k in zip(('Curva', 'Flecha', 'Estrella'), orden):
            copia = o.copy()
            copia.data = o.data.copy()
            bpy.context.scene.collection.objects.link(copia)
            for idx in sorted((x for x in range(len(o.data.splines)) if x != k), reverse=True):
                copia.data.splines.remove(copia.data.splines[idx])
            piezas[nombre] = copia
        bpy.data.objects.remove(o)
    assert set(piezas) == {'Escudo', 'Curva', 'Flecha', 'Estrella'}, f'Piezas inesperadas en {SVG.name}: {sorted(piezas)}'

    raiz = bpy.data.objects.new('Logo', None)
    bpy.context.scene.collection.objects.link(raiz)
    bpy.context.view_layer.update()
    # Centro común, para que las piezas conserven su posición relativa.
    esquinas = [o.matrix_world @ Vector(c) for o in piezas.values() for c in o.bound_box]
    centro = sum(esquinas, Vector())/len(esquinas)
    ancho = max(v.x for v in esquinas)-min(v.x for v in esquinas)
    for nombre, o in piezas.items():
        o.name = nombre
        o.data.extrude = .006
        o.data.bevel_depth = .0012
        o.data.bevel_resolution = 3
        o.data.materials.clear()
        o.data.materials.append(material(nombre, NAVY if nombre == 'Escudo' else VERDE, rugosidad=.32, metal=.25))
        o.location -= centro
        o.parent = raiz
    raiz.scale = (2.0/ancho,)*3
    raiz.rotation_euler = (math.radians(90), 0, 0)   # el SVG llega acostado en el plano XY
    raiz.location = (0, 0, .35)
    return raiz, piezas


def clave(o, cuadro, **valores):
    for prop, v in valores.items():
        setattr(o, prop, v)
        o.keyframe_insert(prop, frame=cuadro)


def animar(raiz, piezas):
    f = lambda seg: round(seg*FPS)+1
    # Cada pieza llega desde su propia profundidad (el eje Z local es la profundidad del SVG),
    # se pasa un poco y se asienta. Orden: escudo, curva, flecha, estrella.
    salidas = {'Escudo': (0, 0, -.12), 'Curva': (-.03, -.03, .16), 'Flecha': (.05, .03, .26), 'Estrella': (0, .04, .3)}
    giros = {'Escudo': -14, 'Curva': 22, 'Flecha': -30, 'Estrella': 140}
    for (nombre, desde), t in zip(salidas.items(), ENCAJE):
        o = piezas[nombre]
        final = o.location.copy()
        inicio = final+Vector(desde)
        clave(o, 1, location=inicio, rotation_euler=(0, 0, math.radians(giros[nombre])))
        clave(o, f(t-1.1), location=inicio, rotation_euler=(0, 0, math.radians(giros[nombre])))
        clave(o, f(t-.08), location=final+Vector(desde)*-.06, rotation_euler=(0, 0, math.radians(-giros[nombre]*.05)))
        clave(o, f(t+.12), location=final, rotation_euler=(0, 0, 0))
        mat = o.data.materials[0]
        # Aparece con un leve brillo mientras viaja.
        p = mat.node_tree.nodes['Principled BSDF']
        p.inputs['Emission Color'].default_value = lineal(MENTA)
        for cuadro, v in [(1, 0), (f(t-1.1), 0), (f(t-.3), .35), (f(t+.25), 0)]:
            p.inputs['Emission Strength'].default_value = v
            p.inputs['Emission Strength'].keyframe_insert('default_value', frame=cuadro)
    # Todo el escudo gira de perfil a frente y sigue derivando muy despacio.
    clave(raiz, 1, rotation_euler=(math.radians(90), 0, math.radians(-38)))
    clave(raiz, f(ENCAJE[-1]+.5), rotation_euler=(math.radians(90), 0, math.radians(3)))
    clave(raiz, f(DURACION), rotation_euler=(math.radians(90), 0, math.radians(-2)))


def luces():
    def area(nombre, pos, mira, energia, color, tam, abertura=180):
        d = bpy.data.lights.new(nombre, 'AREA')
        d.energy, d.color, d.size = energia, color, tam
        d.spread = math.radians(abertura)   # luz dirigida: ilumina el escudo, no la pared
        o = bpy.data.objects.new(nombre, d)
        bpy.context.scene.collection.objects.link(o)
        o.location = pos
        o.rotation_euler = (Vector(mira)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        return o
    area('Clave', (-3.5, -5, 4), (0, 0, .4), 140, (1, .96, .9), 3, 35)       # cálida, arriba a la izquierda
    area('Borde', (.5, 2.2, 2.6), (0, 0, .4), 160, lineal(MENTA)[:3], 1.5, 50)  # contraluz menta
    area('Relleno', (4, -6, -.5), (0, 0, .2), 40, (.85, .92, 1), 5, 60)
    franja = area('Franja', (-5, -3, .4), (0, 0, .4), 0, (1, 1, 1), .35, 25)
    franja.visible_camera = franja.visible_glossy = False   # que no aparezca reflejada en el piso
    franja.data.shape = 'RECTANGLE'
    franja.data.size, franja.data.size_y = .25, 6
    f = lambda seg: round(seg*FPS)+1
    a, b = BARRIDO
    for cuadro, x, e in [(f(a), -4.5, 0), (f(a)+4, -4, 220), (f(b)-4, 4, 220), (f(b), 4.5, 0)]:
        franja.location.x = x
        franja.keyframe_insert('location', frame=cuadro)
        franja.data.energy = e
        franja.data.keyframe_insert('energy', frame=cuadro)


def camara(s):
    d = bpy.data.cameras.new('Camara')
    d.lens = 70                     # lente larga: el escudo no se deforma
    o = bpy.data.objects.new('Camara', d)
    s.collection.objects.link(o)
    s.camera = o
    objetivo = bpy.data.objects.new('Objetivo', None)
    s.collection.objects.link(objetivo)
    objetivo.location = (0, 0, -.55)  # el escudo queda arriba del centro; abajo va el texto
    c = o.constraints.new('TRACK_TO')
    c.target = objetivo
    for cuadro, pos in [(1, (.9, -13.5, 1.6)), (DURACION*FPS, (-.3, -11.8, 1.1))]:
        o.location = pos
        o.keyframe_insert('location', frame=cuadro)
    return o


def revisar_encuadre(s, objetos):
    """Comprueba que el logo armado no se salga del cuadro: al encajar, a la mitad y al final."""
    problemas = []
    for cuadro in (round((ENCAJE[-1]+.3)*FPS), (round(ENCAJE[-1]*FPS)+s.frame_end)//2, s.frame_end):
        s.frame_set(cuadro)
        for o in objetos:
            for esquina in o.bound_box:
                x, y, z = world_to_camera_view(s, s.camera, o.matrix_world @ Vector(esquina))
                if not (.04 < x < .96 and .04 < y < .96 and z > 0):
                    problemas.append((o.name, cuadro, round(x, 2), round(y, 2)))
    print(problemas or 'Encuadre: todo el logo queda dentro del cuadro.')
    return not problemas


def main():
    a = argumentos()
    s = escena(a)
    mundo()
    decorado()
    raiz, piezas = logo()
    animar(raiz, piezas)
    luces()
    camara(s)
    revisar_encuadre(s, piezas.values())
    out = a.out.resolve()
    if a.blend:
        out.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(out/'escudo-3d.blend'))
    if a.still is not None:
        out.parent.mkdir(parents=True, exist_ok=True)
        s.frame_set(a.still)
        s.render.filepath = str(out)
        bpy.ops.render.render(write_still=True)
        return
    if a.frames:
        s.frame_start, s.frame_end = map(int, a.frames.split('-'))
    out.mkdir(parents=True, exist_ok=True)
    s.render.filepath = str(out/'cuadro_')
    bpy.ops.render.render(animation=True)
    print(out)


main()
