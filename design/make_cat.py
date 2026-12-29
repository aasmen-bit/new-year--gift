import numpy as np, cv2
from PIL import Image
src=np.array(Image.open('design/cat-source.png').convert('RGBA'))
H,W=src.shape[:2]
# transparent background: only near-white areas connected to the border
white=(src[...,:3].min(axis=2)>238).astype(np.uint8)
n,lab=cv2.connectedComponents(white,connectivity=4)
border=set(np.unique(np.r_[lab[0],lab[-1],lab[:,0],lab[:,-1]]))-{0}
base=src.copy(); base[np.isin(lab,list(border)),3]=0
P=6
EYES=[((543,408),(55,50),1),((777,423),(57,50),-1)]  # centre, radii, side toward nose
rng=np.random.default_rng(7)
def pix(a):
    s=cv2.resize(a,(a.shape[1]//P,a.shape[0]//P),interpolation=cv2.INTER_AREA)
    return cv2.resize(s,(a.shape[1],a.shape[0]),interpolation=cv2.INTER_NEAREST)
def eye_mask(c,r):
    m=np.zeros((H,W),np.uint8); cv2.ellipse(m,c,r,0,0,360,255,-1); return (pix(m)>100).astype(np.uint8)*255
def furred(img,mask,c=None,r=(62,57)):
    if c is None:
        fill=cv2.inpaint(img[...,:3].copy(),mask,7,cv2.INPAINT_NS)
        img[...,:3][mask>0]=pix(fill)[mask>0]; return
    ys,xs=np.nonzero(mask)
    cx=(xs//P)*P+P/2; cy=(ys//P)*P+P/2
    u=(cx-c[0])/r[0]; v=(cy-c[1])/r[1]
    d=np.maximum(np.hypot(u,v),0.05)
    k=(1.32+(1-np.minimum(d,1))*0.5)/d            # mirror outward across the rim: keeps real fur texture
    sx=np.clip(c[0]+u*k*r[0],0,W-1).astype(int); sy=np.clip(c[1]+v*k*r[1],0,H-1).astype(int)
    img[ys,xs,:3]=base[sy,sx,:3]
def stroke(img,pts,col=(24,14,16),t=2):
    g=np.zeros((H//P+1,W//P+1),np.uint8)
    q=np.array([[x//P,y//P] for x,y in pts],np.int32)
    cv2.polylines(g,[q],False,255,t)
    g=np.repeat(np.repeat(g,P,0),P,1)[:H,:W]
    img[g>0]=(*col,255)
def arc(c,w,h,up):
    x,y=c; s=-1 if up else 1
    return [(int(x+w*u), int(y+s*h*(1-u*u))) for u in np.linspace(-1,1,15)]
def even(a):
    return cv2.resize(a,(W,H),interpolation=cv2.INTER_NEAREST) if a.shape[:2]!=(H,W) else a
_p=pix
pix=lambda a: even(_p(a))
def lids(img,c,s):
    # веко: плавный переход окружающей шерсти на сетке арт-пикселей + штрихи по росту шерсти
    small=cv2.resize(img[...,:3],(W//P,H//P),interpolation=cv2.INTER_AREA)
    m=np.zeros(small.shape[:2],np.uint8); cx,cy=c[0]//P,c[1]//P
    cv2.ellipse(m,(cx,cy),(10,9),0,0,360,255,-1)
    fill=cv2.inpaint(small,m,6,cv2.INPAINT_TELEA).astype(float)
    ys,xs=np.nonzero(m)
    line=(ys*1.0-s*xs*0.8).astype(int); seg=(xs+ys)//5
    tone={}
    for y,x,l,g in zip(ys,xs,line,seg):
        k=tone.setdefault((l//2,g),rng.choice([0.72,0.86,1.0,1.0,1.14,1.3]))
        fill[y,x]*=np.array([k*1.04,k,k*0.94])
    big=cv2.resize(np.clip(fill,0,255).astype(np.uint8),(W//P*P,H//P*P),interpolation=cv2.INTER_NEAREST)
    bm=cv2.resize(m,(W//P*P,H//P*P),interpolation=cv2.INTER_NEAREST)
    h,w=bm.shape
    img[:h,:w,:3][bm>0]=big[bm>0]
def closed(happy):
    im=base.copy()
    for c,r,s in EYES:
        lids(im,c,s)
        a=arc((c[0],c[1]+(10 if happy else -4)),46,24 if happy else 16,happy)
        stroke(im,[(x,y-13 if happy else y+13) for x,y in a[1:-1]],(226,160,104),t=1)
        stroke(im,a)
    return im
def happy():
    im=closed(True)
    ov=im[...,:3].astype(float)
    for c in [(485,490),(845,505)]:
        m=np.zeros((H,W),np.uint8); cv2.ellipse(m,c,(36,18),0,0,360,255,-1)
        a=(pix(m)>110)[...,None]*0.45
        ov=ov*(1-a)+np.array([238,120,125])*a
    im[...,:3]=ov.astype(np.uint8)
    return im
def sad():
    im=base.copy()
    for c,r,s in EYES:
        x,y=c
        # drooping upper lid: high near the nose, low at the outer corner
        inner=(x+s*56,y-40); outer=(x-s*58,y-4)
        lid=np.zeros((H,W),np.uint8)
        cv2.fillPoly(lid,[np.array([inner,outer,(outer[0],y-62),(inner[0],y-62)],np.int32)],255)
        furred(im,cv2.bitwise_and(lid,eye_mask(c,(62,57))),c)
        stroke(im,[outer,(x-s*18,y-36),inner],t=1)
        stroke(im,[(x+s*52,y-80),(x+s*12,y-70),(x-s*30,y-56)],(226,165,110),t=1)
        cv2.rectangle(im,(x-24,y+14),(x-7,y+31),(255,244,232,255),-1)
    m=np.zeros((H,W),np.uint8); cv2.rectangle(m,(596,570),(674,612),255,-1)
    furred(im,m)
    stroke(im,arc((634,590),32,13,True),t=1)
    return im
def ears(img,left,right):
    out=img.copy()
    for (x0,x1,pivot,ang) in [(360,540,(455,300),left),(780,1010,(890,310),right)]:
        if not ang: continue
        poly=np.array([(x0,0),(x1,0),(x1,215 if x0<600 else 300),(pivot[0],pivot[1]),(x0,300 if x0<600 else 215)],np.int32)
        m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[poly],255)
        layer=img.copy(); layer[m==0]=0
        M=cv2.getRotationMatrix2D(pivot,ang,1)
        rot=cv2.warpAffine(layer,M,(W,H),flags=cv2.INTER_NEAREST)
        # основание уха остаётся на месте, чтобы не было щели
        keep=np.zeros((H,W),np.uint8); cv2.circle(keep,pivot,70,255,-1)
        out[(m>0)&(keep==0)]=0
        put_=rot[...,3]>0
        out[put_]=rot[put_]
        inner=cv2.erode((img[...,3]>0).astype(np.uint8),np.ones((41,41),np.uint8))
        hole=(out[...,3]==0)&(inner>0)
        out[hole]=img[hole]
    return out
frames={'neutral':base,'blink':closed(False),'ear':ears(base,7,0),'happy':happy(),'sad':ears(sad(),11,-11)}
ys,xs=np.nonzero(base[...,3]); box=(xs.min()-24,max(0,ys.min()-12),xs.max()+24,ys.max()+6)
for k,v in frames.items():
    t=Image.fromarray(v).crop(box); t=t.resize((t.width//2,t.height//2),Image.LANCZOS)
    t.quantize(160,method=Image.Quantize.FASTOCTREE).save(f'src/features/cat/img/{k}.png',optimize=True)
    print(k,t.size)
sheet=Image.new('RGBA',(2350,900),(250,240,232,255))
for i,v in enumerate(frames.values()):
    sheet.alpha_composite(Image.fromarray(v).crop((430,300,900,660)),(i*470,0))
    t=Image.fromarray(v).crop(box).resize((370,540),Image.NEAREST); sheet.alpha_composite(t,(i*470+50,360))
sheet.save('/home/claude/cat/sheet2.png')
