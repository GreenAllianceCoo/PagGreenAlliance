"""Tu mundo de beneficios. Coordenadas de diseño en 1080 x 1920, tiempos en segundos."""
import argparse
from contextlib import contextmanager
from functools import lru_cache
import io
import json
from math import sin, cos, radians, pi, exp
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
from scipy import ndimage
import skia as sk
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

STUDIO = Path(__file__).resolve().parents[1]
PUBLIC = STUDIO.parent / 'public'
WHITE, INK = 'FFFFFF', '0A302C'
SAMPLE = sk.SamplingOptions(sk.FilterMode.kLinear)
DURATION = 10
# Golpes musicales que también marcan la llegada de los objetos.
REVEAL, CARD, PARTNERS, PHONE, TAP, END = .75, 2.25, 4, 6, 7.75, 8.25

def mix(a,b,f):
    return a+(b-a)*f

def unit(t,a,b):
    return max(0,min(1,(t-a)/(b-a)))

def ease(t,a,b):
    p=unit(t,a,b)
    return p*p*(3-2*p)

def out(t,a,b):
    return 1-(1-unit(t,a,b))**4

def pop(t,a,b):
    p=unit(t,a,b)-1
    return 1+2.45*p**3+1.45*p*p

def rgba(rgb,a=1):
    return (round(255*min(1,max(0,a)))<<24)|int(rgb,16)

def paint(rgb=WHITE,a=1,stroke=0,blur=0):
    p=sk.Paint(AntiAlias=True, Color=rgba(rgb,a))
    if stroke:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(sk.Paint.kRound_Cap)
    if blur:
        p.setMaskFilter(sk.MaskFilter.MakeBlur(sk.BlurStyle.kNormal_BlurStyle,blur))
    return p

def gradient(start,end,colors,positions=None):
    p=paint()
    p.setShader(sk.GradientShader.MakeLinear([start,end],
        [rgba(i) if isinstance(i,str) else i for i in colors],positions))
    return p

def light(c,x,y,r,color,a):
    p=paint()
    p.setShader(sk.GradientShader.MakeRadial((x,y),r,[rgba(color,a),rgba(color,a*.28),rgba(color,0)],[0,.4,1]))
    c.drawCircle(x,y,r,p)

def rect(x,y,w,h):
    return sk.Rect.MakeXYWH(x-w/2,y-h/2,w,h)

def box(c,x,y,w,h,r,p):
    c.drawRoundRect(rect(x,y,w,h),r,r,p)

def fit(c,im,x,y,w,h=None,alpha=1):
    f=min(w/im.width(),h/im.height() if h else 10000)
    c.drawImageRect(im,rect(x,y,f*im.width(),f*im.height()),SAMPLE,paint(WHITE,alpha))

@contextmanager
def transform(c,x=0,y=0,s=1,roll=0):
    c.save()
    c.translate(x,y)
    c.rotate(roll)
    c.scale(s,s)
    try:
        yield
    finally:
        c.restore()

@lru_cache(None)
def asset(rel):
    with Image.open(PUBLIC/rel) as im:
        im=im.convert('RGBA')
        return sk.Image.fromarray(np.array(im.crop(im.getbbox())),sk.ColorType.kRGBA_8888_ColorType)

@lru_cache(None)
def wordmark():
    data=sk.MemoryStream.MakeFromFile(str(PUBLIC/'logos/blanco/green-alliance-wordmark-blanco.svg'))
    svg=sk.SVGDOM.MakeFromStream(data)
    surf=sk.Surface(1440,234)
    surf.getCanvas().scale(1440/4118,1440/4118)
    svg.render(surf.getCanvas())
    return surf.makeImageSnapshot()

@lru_cache(None)
def font_face(display):
    family='BricolageGrotesque' if display else 'Manrope'
    ft=TTFont(STUDIO/f'assets/tipografias/{family}.ttf')
    axes={'wght':680,'opsz':64,'wdth':100} if display else {'wght':600}
    instantiateVariableFont(ft,axes,inplace=True)
    data=io.BytesIO()
    ft.save(data)
    return sk.Typeface.MakeFromData(sk.Data.MakeWithCopy(data.getvalue()))

@lru_cache(None)
def type_run(txt,size,display,track):
    f=sk.Font(font_face(display),size)
    f.setSubpixel(True)
    f.setHinting(sk.FontHinting.kNone)
    g=f.textToGlyphs(txt)
    if 0 in g:
        raise ValueError(f'Falta un carácter en {txt}')
    pts=[]
    x=0
    for w in f.getWidths(g):
        pts.append(sk.Point(x,0))
        x+=w+size*track
    return sk.TextBlob.MakeFromPosText(txt,pts,f),x-size*track

def label(c,txt,x,y,size,rgb=INK,maxw=900,align=.5,display=True,track=None,a=1):
    if track is None:
        track=-.021 if display else -.014
    blob,w=type_run(txt,size,display,track)
    with transform(c,x,y,min(1,maxw/w)):
        c.drawTextBlob(blob,-w*align,0,paint(rgb,a))

def title(c,t,index,start,finish,y,sz,colors):
    for j,line in enumerate(cfg['titulos'][index]):
        k=out(t,start+.085*j,start+.085*j+.51)
        leave=ease(t,finish+.04*j,finish+.04*j+.28)
        if k<=0 or leave>=1:
            continue
        with transform(c,540,y+j*sz*.96):
            c.clipRect(sk.Rect.MakeLTRB(-529,-.88*sz,529,.27*sz))
            label(c,line,0,sz*(1.13*(1-k)-1.17*leave),sz,colors[j],864)

def projection(w,h,yaw,pitch,z=0):
    # Plano de un sólido a profundidad z, con cámara fija.
    a,b=radians(yaw),radians(pitch)
    corners=[(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)]
    pts=[]
    for x,y in corners:
        xx=x*cos(a)+z*sin(a)
        zz=z*cos(a)-x*sin(a)
        yy=y*cos(b)-zz*sin(b)
        zz=y*sin(b)+zz*cos(b)
        sc=2400/(2400-zz)
        pts.append((xx*sc,yy*sc))
    m=sk.Matrix()
    if not m.setPolyToPoly(corners,pts):
        raise ValueError('Proyección singular')
    return m

def sparkle(c,x,y,r,a=1):
    if r<.1: return
    with transform(c,x,y,r):
        light(c,0,0,3,'CEFFDD',.55*a)
        p=sk.Path()
        p.moveTo(0,-1)
        p.quadTo(.045,-.05,1.6,0)
        p.quadTo(.045,.05,0,1)
        p.quadTo(-.045,.05,-1.6,0)
        p.quadTo(-.045,-.05,0,-1)
        c.drawPath(p,paint('FDFFDD',a))

@lru_cache(None)
def environment(dark):
    # Superficie con luz difusa y grano fijo para evitar bandas en el fondo.
    y,x=np.mgrid[0:1920,0:1080].astype('f')
    def glow(cx,cy,rx,ry):
        return np.exp(-((x-cx)/rx)**2-((y-cy)/ry)**2)[:,:,None]
    noise=np.random.default_rng(cfg['semilla']).normal(0,1.28,(1920,1080,1))
    if dark:
        col=[2,19,22]+glow(500,730,650,720)*[6,65,47]+glow(-30,60,650,680)*[26,60,38]+glow(1080,1700,570,520)*[3,46,32]
    else:
        col=[249,251,242]-glow(970,1300,890,800)*[99,35,53]-glow(-150,0,780,620)*[69,27,41]
    return sk.Image.fromarray(np.dstack((np.clip(col+noise,0,255).astype('uint8'),np.full(x.shape,255,'uint8'))),sk.ColorType.kRGBA_8888_ColorType)

def orbits(c,t,dark):
    col='90F6C0' if dark else '36A476'
    cx=540
    cy=800 if dark else 1030
    with transform(c,cx,cy,1,-26+3*sin(t*.95)):
        for j,(rx,ry) in enumerate([(920,477),(964,503),(1050,540),(1390,768)]):
            c.drawOval(rect(0,0,2*rx,2*ry),paint(col,.17 if dark else .23,1.6))
            a=t*(.36 if j%2 else -.43)+j*2.21+1.21
            for theta in [a,a+pi]:
                x,y=rx*cos(theta),ry*sin(theta)
                light(c,x,y,43,col,.38)
                c.drawCircle(x,y,5+j,paint('EBFFDA' if dark else '7CC8AD',.92))
        for j in range(15):
            c.drawOval(rect(0,0,2600+25*j,1620+14*j),paint(col,.085,1.25))
    if dark:
        for x,y,r,phase in stars:
            c.drawCircle(x+sin(phase+t)*11,(y-t*20)%1920,r,paint('CAF9D7',.34+.22*sin(t*1.9+phase)))

@lru_cache(None)
def shield_surfaces():
    # Bisel según distancia al contorno del isotipo, con normales e iluminación de estudio.
    mask=np.array(Image.open(PUBLIC/'logos/blanco/green-alliance-isotipo-blanco-1024.png').convert('RGBA'))[:,:,3]
    dist=ndimage.distance_transform_edt(mask>127)
    ny,nx=np.gradient(ndimage.gaussian_filter(np.minimum(dist,10),2.1))
    y,x=np.mgrid[0:1024,0:1024]/1024
    u=y+.36*x
    tone=np.interp(u,[0,.21,.34,.51,.57,.7,.87,1.12,1.35],[.47,.92,.98,.61,.48,.88,.99,.49,.92])
    tone=np.clip(tone*.96+.72*ny+.46*nx-.24*np.hypot(nx,ny),0,1)
    def layer(col):
        return sk.Image.fromarray(np.dstack((np.uint8(col),mask)),sk.ColorType.kRGBA_8888_ColorType)
    face=layer(np.stack([np.interp(tone,[0,.32,.82,1],values) for values in
                     [[6,54,180,255],[60,149,240,255],[48,115,211,235]]],axis=-1))
    wall=layer(np.stack([np.interp((y-.23*x)%1,[0,.28,.43,.47,.53,.68,1],values)
                 for values in [[9,61,10,130,7,20,9],[68,173,66,216,55,99,68],[48,133,53,174,34,68,48]]],axis=-1))
    return face,wall

def shield(c,t):
    move=ease(t,1.64,CARD)
    entry=out(t,-.13,1.18)
    size=mix(1730,640,entry)*(1-.82*move)
    yaw=mix(-68,7,out(t,0,1.3))+4*sin(3*t)-29*move
    pitch=mix(19,-5,entry)+9*move
    cx,cy,sc,roll,ay,ap=card_pose(t)
    m=projection(CW,CH,ay,ap)
    u,v=m.mapXY(-350,-166)
    angle=radians(roll)
    dock=out(t,1.76,CARD)
    x=mix(540,cx+sc*(cos(angle)*u-sin(angle)*v),move)
    y=mix(mix(811,718,entry)+16*sin(3.4*t),cy+sc*(sin(angle)*u+cos(angle)*v),move)
    size=mix(size,86*sc,ease(t,1.95,CARD))
    yaw=mix(yaw,ay,dock)
    pitch=mix(pitch,ap,dock)
    face,wall=shield_surfaces()
    with transform(c,x,y,size/1024,mix(-26,3,entry)-move*10):
        for z in range(-62,0,3):
            with transform(c):
                c.concat(projection(1024,1024,yaw,pitch,z))
                c.drawImage(wall,-512,-512,SAMPLE)
        with transform(c):
            c.concat(projection(1024,1024,yaw,pitch))
            c.drawImage(face,-512,-512,SAMPLE)
            pos=-1250+1450*t
            if -1024<pos<1024:
                # Luz especular recortada por el alfa de la cara.
                c.saveLayer(rect(0,0,1024,1024),None)
                c.drawImage(face,-512,-512,SAMPLE)
                sh=gradient((pos-300,80),(pos+300,-140),[rgba(WHITE,0),rgba('FFFFEB',.83),rgba(WHITE,0)])
                sh.setBlendMode(sk.BlendMode.kSrcATop)
                c.drawRect(rect(0,0,1024,1024),sh)
                c.restore()
            sparkle(c,410,-337,78*exp(-((t-1.05)/.15)**2))

CW,CH=864,524

def clipped(c,x,y,w,h,r):
    c.clipRRect(sk.RRect.MakeRectXY(rect(x,y,w,h),r,r),doAntiAlias=True)

@lru_cache(None)
def membership():
    s=sk.Surface(CW*2,CH*2)
    c=s.getCanvas()
    c.scale(2,2)
    c.translate(CW/2,CH/2)
    clipped(c,0,0,CW,CH,49)
    c.drawPaint(gradient((-410,-250),(410,245),['277961',cfg['oscuro'],'062F2B']))
    light(c,425,-165,480,'4EC697',.4)
    c.drawCircle(-365,315,230,paint('307B66',.27))
    # Trama del carné inspirada en los arcos del fondo.
    with transform(c,396,80,1,-42):
        for i in range(48):
            c.drawOval(rect(0,0,365+i*13,233+i*6),paint('A1FFE0',.19,1.15))
            c.rotate(.64)
    fit(c,asset('logos/blanco/green-alliance-isotipo-blanco-512.png'),250,76,275,293,.12)
    box(c,268,-166,227,52,26,paint(cfg['menta']))
    c.drawCircle(182,-166,6,paint(INK))
    label(c,'Asociado activo',278,-158,22,INK,180,display=False)
    label(c,'AFILIADO TITULAR',-380,-12,21,'C3F4DB',446,0,False,.11)
    label(c,cfg['persona_ficticia'],-383,62,70,WHITE,650,0)
    c.drawLine(-380,110,380,110,paint('B6E1CC',.4,1.35))
    label(c,'Cédula',-380,160,22,'C3F4DB',300,0,False)
    label(c,'•••• ••• 482',-380,202,33,WHITE,330,0,False,.06)
    label(c,'Carné digital',380,201,30,WHITE,340,1,False)
    return s.makeImageSnapshot()

def membership_face(c,t,docked=True):
    fit(c,membership(),0,0,CW)
    fit(c,wordmark(),-157,-166,294,alpha=ease(t,2.08,2.3))
    if docked:
        fit(c,asset('logos/blanco/green-alliance-isotipo-blanco-512.png'),-350,-166,75,79)
    with transform(c):
        clipped(c,0,0,CW,CH,49)
        pos=(t-2.68)*1350
        if abs(pos)<1030:
            p=gradient((pos-308,80),(pos+295,-166),[rgba(WHITE,0),rgba('FFFEE2',.22),rgba(WHITE,.04),rgba(WHITE,0)],[0,.51,.65,1])
            c.drawPaint(p)
    p=gradient((-420,-244),(386,273),['F8FFEB','659E85','DBFFDD','498B74'])
    p.setStyle(sk.Paint.kStroke_Style)
    p.setStrokeWidth(3)
    box(c,0,0,CW-3,CH-3,49,p)

def card_pose(t):
    k=ease(t,1.73,2.27)
    settle=ease(t,3.33,4.12)
    x=540+18*sin((t-2.25)*3)
    y=1037+21*sin((t-2.25)*3)+settle*12
    sc=.86*(.05+.95*pop(t,1.74,2.46))*(1-.2*settle)
    yaw=55*(1-k)+15*sin((t-2.45)*2.57)
    pitch=-18*(1-k)+9*cos((t-2.28)*2.48)
    roll=-22*(1-k)-4+4*settle+2*sin((t-2.25)*2.56)
    return x,y,sc,roll,yaw,pitch

def card(c,t):
    if t<1.75: return
    x,y,s,roll,yaw,pitch=card_pose(t)
    dock=ease(t,5.58,6.33)
    # La tarjeta termina en las mismas coordenadas de la pantalla del teléfono.
    px,py,ps,pr,ya,pi_=phone_pose(t)
    if dock:
        # Evita que el carné siga al teléfono cuando este aún está fuera del cuadro.
        py=min(py,1250)
        x,y,s,roll,yaw,pitch=[mix(a,b,dock) for a,b in zip(
            (x,y,s,roll,yaw,pitch),(px,py-197*ps,ps*490/CW,pr,ya,pi_))]
    with transform(c,x,y,s,roll):
        if dock<1:
            box(c,0,78,806,475,64,paint('092F29',.30*(1-dock),blur=41))
            box(c,0,36,832,483,52,paint('0B291C',.23*(1-dock),blur=19))
        for z in (-15,-10,-5):
            with transform(c):
                c.concat(projection(CW,CH,yaw,pitch,z))
                box(c,0,0,CW,CH,49,paint('06251F'))
        c.concat(projection(CW,CH,yaw,pitch))
        membership_face(c,t,t>=CARD)

@lru_cache(None)
def logo_tile(slug):
    s=sk.Surface(528,368)
    c=s.getCanvas()
    c.scale(2,2)
    box(c,132,92,264,184,36,paint(WHITE))
    box(c,132,92,262,182,36,paint('DFEAE2',1,2))
    fit(c,asset(f'convenios/logos/{slug}.png'),132,92,216,147)
    return s.makeImageSnapshot()

def partners(c,t):
    for i,slug in enumerate(cfg['convenios']):
        beat=3.60+i*.091
        if t<=beat: continue
        opening=pop(t,beat,beat+.49)
        x0,y0,a0=[(340,688,-9),(740,677,8),(216,1416,-7),(540,1456,3),(864,1408,8)][i]
        x=mix(540,x0,opening)+8*sin(4*t+i*1.4)
        y=mix(1070,y0,opening)+14*sin(3.3*t+i*1.2)
        a=a0*opening+2*cos(2.8*t+i*.75)
        s=opening*(1.14 if i<2 else .99)
        leave=ease(t,5.49+i*.065,6.05+i*.065)
        x=mix(x,540+(i-2)*80,leave)
        y=mix(y,1110,leave)
        s*=1-leave
        if s<.01: continue
        with transform(c,x,y,s,a):
            box(c,0,19,242,160,37,paint('064131',.23,blur=16))
            box(c,0,5,261,184,37,paint('CBDBCF'))
            fit(c,logo_tile(slug),0,0,264)

def phone_pose(t):
    p=ease(t,5.30,6.05)
    turn=ease(t,6.32,7.63)
    return (540, mix(2700,1000,p)+turn*14, .91+.058*turn, 15*(1-p)-4*turn,
            -24*(1-p)+11*turn, 8*(1-p)-5*turn)

def device(c,t):
    if t<5.30: return
    x,y,s,r,ya,pi_=phone_pose(t)
    with transform(c,x,y,s,r):
        box(c,0,60,624,1220,111,paint('0F4730',.29,blur=45))
        for z in range(-33,0,4):
            with transform(c):
                c.concat(projection(620,1252,ya,pi_,z))
                box(c,0,0,621,1252,104,gradient((0,-621),(0,620),['162929','A3C3BE','2B3E40','91A69F','283739','CFDAD4','2D3632']))
        c.concat(projection(620,1252,ya,pi_))
        metal=gradient((-210,-622),(314,603),['F6F4EB','344342','A8BBB8','142726','CDDCD8','475152','F9FFFF'])
        box(c,0,0,622,1252,104,metal)
        box(c,0,0,611,1241,100,paint('061414'))
        box(c,0,0,578,1207,85,paint('F5F9F6'))
        box(c,0,-554,162,45,23,paint('020909'))
        c.drawCircle(55,-554,10,paint('182725'))
        c.drawCircle(57,-557,4,paint('384F67'))
        label(c,'9:41',-183,-544,24,INK,110,display=False)
        for i in range(4):
            box(c,151+i*8,-548-i*2,5,7+4*i,2,paint(INK))
        box(c,208,-552,32,15,4,paint(INK,1,2))
        box(c,206,-552,22,9,2,paint(INK))
        label(c,'Mi cuenta',-240,-405,54,cfg['navy'],420,0)
        for yy in range(-452,-420,12):
            c.drawLine(205,yy,237,yy,paint(cfg['verde'],1,4))
        if t>=6.33:
            with transform(c,0,-197,490/CW):
                membership_face(c,t)
        label(c,'Mis convenios',-242,40,38,cfg['navy'],472,0)
        with transform(c):
            clipped(c,0,303,542,476,32)
            for i,slug in enumerate(cfg['convenios']):
                name,kind=cfg['fichas'][slug]
                yy=152+157*i+146*(1-out(t,6.01+.054*i,6.48+.054*i))-314*ease(t,6.73,7.49)
                if yy>640 or yy<0: continue
                box(c,0,yy,494,145,28,paint(WHITE))
                box(c,0,yy,494,145,28,paint('D7E7E0',1,1.5))
                fit(c,asset(f'convenios/logos/{slug}.png'),-169,yy,121,109)
                label(c,name,-86,yy-5,30,cfg['navy'],276,0)
                label(c,kind,-86,yy+31,21,'486458',269,0,False)
                c.drawLine(204,yy-10,214,yy,paint(cfg['verde'],1,4))
                c.drawLine(214,yy,204,yy+10,paint(cfg['verde'],1,4))
        box(c,0,577,200,9,5,paint('0C2320'))

def iris(c,x,y,r):
    p=sk.Path()
    p.addCircle(x,y,r)
    c.clipPath(p,doAntiAlias=True)

def closing(c,t):
    center=1018
    k=out(t,7.95,8.61)
    with transform(c,540,mix(center,746,k),.23+.77*k):
        fit(c,asset('logos/blanco/green-alliance-logo-blanco-1200.png'),0,0,687,alpha=k)
    appear=pop(t,8.19,8.77)
    if appear>0:
        with transform(c,540,1139,appear):
            box(c,0,12,601,138,73,paint('08221A',.29,blur=17))
            box(c,0,0,606,146,73,gradient((-245,-75),(221,66),['C8FFD6',cfg['menta']]))
            label(c,cfg['llamada'],-41,25,77,INK,423)
            with transform(c,209+6*sin(6*t),0,1,-38):
                p=paint(INK,1,8)
                c.drawLine(-26,0,24,0,p)
                c.drawLine(24,0,4,-21,p)
                c.drawLine(24,0,4,21,p)
    k=out(t,8.32,8.88)
    label(c,cfg['sitio'],540,1314+30*(1-k),44,WHITE,857,display=False,a=k)

def scene(t,w):
    s=sk.Surface(w,w*16//9)
    c=s.getCanvas()
    c.scale(w/1080,w/1080)
    if t<2.26:
        fit(c,environment(True),540,960,1080)
        orbits(c,t,True)
        title(c,t,0,.36,1.64,1198,137,[WHITE,cfg['menta']])
        fit(c,wordmark(),540,1490,505,alpha=ease(t,.54,.91)*(1-ease(t,1.53,1.81)))
    if 1.65<t<8.20:
        with transform(c):
            if t<2.26:
                radius=1500*ease(t,1.65,2.26)
                c.drawCircle(540,766,radius+30,paint(cfg['menta']))
                iris(c,540,766,radius)
            fit(c,environment(False),540,960,1080)
            orbits(c,t,False)
            title(c,t,1,1.98,3.37,452,163,[cfg['navy'],cfg['verde']])
            title(c,t,2,3.66,5.46,343,114,[cfg['navy'],cfg['verde']])
            title(c,t,3,5.87,7.60,326,97,[cfg['navy']])
            partners(c,t)
            device(c,t)
            if t<6.33:
                card(c,t)
    if t<CARD:
        shield(c,t)
    if t>=7.5:
        k=ease(t,7.52,TAP)
        if t<TAP:
            light(c,540,1018,140*k+1,cfg['verde'],.72*k)
            sparkle(c,540,1018,60*k,k)
        else:
            with transform(c):
                radius=1260*ease(t,TAP,8.18)
                c.drawCircle(540,1018,radius+125*out(t,TAP,TAP+.1),paint('BDFBAD'))
                c.drawCircle(540,1018,radius+64*out(t,TAP,TAP+.1),paint(cfg['verde']))
                iris(c,540,1018,radius)
                fit(c,environment(True),540,960,1080)
                orbits(c,t,True)
                closing(c,t)
    return s

def configure(path):
    global cfg, stars
    cfg=json.loads(path.read_text(encoding='utf-8'))
    if len(cfg['convenios'])!=5 or [len(s) for s in cfg['titulos']]!=[2,2,2,1]:
        raise ValueError('Se esperan cinco convenios y títulos de 2, 2, 2 y 1 líneas.')
    rng=np.random.default_rng(cfg['semilla'])
    stars=rng.uniform([0,0,1,0],[1080,1920,3,2*pi],(78,4))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config',type=Path,default=STUDIO/'proyectos/beneficios.json')
    parser.add_argument('--size',type=int,choices=[360,540,720,1080],default=1080)
    parser.add_argument('--fps',type=int,choices=[24,30,60],default=60)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--still',type=float)
    parser.add_argument('--mute',action='store_true')
    args=parser.parse_args()
    configure(args.config)
    dest=args.out.resolve()
    if dest.exists(): parser.error('Usa una ruta nueva para conservar la versión anterior.')
    dest.parent.mkdir(parents=True,exist_ok=True)
    w=args.size
    if args.still is not None:
        if not 0<=args.still<DURATION or dest.suffix.lower()!='.png':
            parser.error('Elige un segundo entre 0 y 10 y un archivo PNG.')
        scene(args.still,w).makeImageSnapshot().save(str(dest),sk.kPNG)
        return
    if dest.suffix.lower()!='.mp4': parser.error('La salida debe ser un MP4.')
    with TemporaryDirectory(dir=dest.parent) as tmp:
        temp=Path(tmp)
        cmd=['ffmpeg','-nostdin','-v','error','-f','rawvideo','-pix_fmt','rgba','-s',f'{w}x{w*16//9}',
             '-r',str(args.fps),'-i','pipe:0']
        if not args.mute:
            from sonido import track
            track(temp/'banda.wav',cfg['semilla'],DURATION,(REVEAL,CARD,PARTNERS,PHONE,TAP,END))
            cmd+=['-i',str(temp/'banda.wav'),'-c:a','aac','-b:a','320k','-cutoff','16800']
        cmd+=['-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709,setsar=1',
              '-color_range','tv','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
              '-c:v','libx264','-threads','4','-crf','16','-preset','veryfast','-movflags','+faststart',str(temp/'clip.mp4')]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for i in range(DURATION*args.fps):
                frame=scene(i/args.fps,w).toarray(colorType=sk.ColorType.kRGBA_8888_ColorType)
                proc.stdin.write(memoryview(frame).cast('B'))
                if i%args.fps==0: print(f'{i//args.fps}/{DURATION} s',flush=True)
        if proc.returncode: raise SystemExit(proc.returncode)
        (temp/'clip.mp4').rename(dest)
    print(dest)

if __name__=='__main__':
    main()
