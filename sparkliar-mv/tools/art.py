"""Cut character poses / props out of the 4x-upscaled reference sheet -> assets/art/*.png (RGBA) + *_ol.png (outline silhouette)"""
import cv2, numpy as np, json, sys, os
S=sys.argv[1]; OUT=sys.argv[2]
sheet=cv2.imread(f'{S}/art/sheet_x4.png', cv2.IMREAD_COLOR)  # BGR
K=4
# name: (x0,y0,x1,y1) in original sheet px ; erase: list of shapes in ORIGINAL sheet px (rect or line)
CROPS={
 'front':   dict(box=(150,170,575,1105), erase=[('rect',150,170,190,1105),('rect',150,236,262,252),('rect',150,1072,268,1090),
                                               ('line',453,281,500,243,7),('rect',505,215,575,262),('line',486,648,528,672,7),('line',523,716,478,768,7),('rect',528,650,575,730),('rect',530,820,575,1105)]),
 'back':    dict(box=(675,180,1035,1115), erase=[('rect',675,560,700,760)]),
 'profile': dict(box=(1060,175,1275,520), erase=[]),
 'ex_smirk':dict(box=(1380,150,1630,455), erase=[]),
 'ex_sing': dict(box=(1640,140,1965,460), erase=[('rect',1640,300,1700,380)]),
 'ex_prank':dict(box=(1350,495,1680,795), erase=[]),
 'ex_pout': dict(box=(1680,495,1965,795), erase=[('rect',1680,700,1730,790)]),
 'horn':    dict(box=(540,255,670,460), erase=[('rect',540,255,566,300)]),
 'mic':     dict(box=(1030,880,1160,1095), erase=[('rect',1095,1000,1160,1095)]),
 'choker':  dict(box=(1160,900,1275,1000), erase=[('rect',1225,960,1275,1000)]),
 'bracelet':dict(box=(1095,1000,1210,1100), erase=[('rect',1095,1000,1160,1012)]),
 'pins':    dict(box=(1205,940,1340,1095), erase=[('rect',1205,940,1260,975)]),
 'sleeve':  dict(box=(1030,580,1160,800), erase=[]),
 'tank':    dict(box=(1170,580,1345,810), erase=[('rect',1170,580,1183,810)]),
}
def paper_color(img):
    b=np.concatenate([img[:8].reshape(-1,3),img[-8:].reshape(-1,3),img[:,:8].reshape(-1,3),img[:,-8:].reshape(-1,3)])
    return np.median(b,axis=0)
meta={}
for name,cfg in CROPS.items():
    x0,y0,x1,y1=[v*K for v in cfg['box']]
    img=sheet[y0:y1,x0:x1].copy()
    pc=paper_color(img)
    for e in cfg['erase']:
        if e[0]=='rect':
            ax,ay,bx,by=[v*K for v in e[1:5]]
            img[max(0,ay-y0):max(0,by-y0), max(0,ax-x0):max(0,bx-x0)]=pc
        else:
            ax,ay,bx,by=[v*K for v in e[1:5]]
            cv2.line(img,(ax-x0,ay-y0),(bx-x0,by-y0),tuple(float(c) for c in pc),e[5]*K,cv2.LINE_AA)
    lab=cv2.cvtColor(img,cv2.COLOR_BGR2LAB).astype(np.float32)
    pl=cv2.cvtColor(np.uint8([[pc]]),cv2.COLOR_BGR2LAB).astype(np.float32)[0,0]
    d=np.sqrt(((lab-pl)**2*np.array([0.6,1.6,1.6])).sum(axis=2))
    TOL=cfg.get('tol',11.0)
    paperlike=(d<TOL).astype(np.uint8)
    # background = paper-like pixels connected to the crop border
    n,lbl=cv2.connectedComponents(paperlike,connectivity=4)
    border=np.unique(np.concatenate([lbl[0],lbl[-1],lbl[:,0],lbl[:,-1]])); border=border[border!=0]
    bg=np.isin(lbl,border)
    fg=(~bg).astype(np.uint8)
    # enclosed paper islands (gaps between hair strands / arm and body / pin loops): strict paper colour, not skin or highlights
    strict=((d<cfg.get('itol',6.0))&(fg==1)).astype(np.uint8)
    n2,l2,st2,_=cv2.connectedComponentsWithStats(strict,connectivity=4)
    for i in range(1,n2):
        if st2[i,cv2.CC_STAT_AREA]>cfg.get('imin',110):
            comp=(l2==i).astype(np.uint8)
            fg[cv2.dilate(comp,np.ones((5,5),np.uint8))==1]=0
    # drop specks, keep main body (+ everything for keep_all)
    n,lbl,stats,_=cv2.connectedComponentsWithStats(fg,connectivity=8)
    if n>1:
        areas=stats[1:,cv2.CC_STAT_AREA]; main=1+int(np.argmax(areas))
        keep=np.zeros_like(fg)
        for i in range(1,n):
            if i==main or (cfg.get('keep_all') and stats[i,cv2.CC_STAT_AREA]>400): keep[lbl==i]=1
        fg=keep
    # close tiny interior holes that are paper-like islands (highlights) – already kept since not border-connected
    fg=cv2.morphologyEx(fg,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
    er=cv2.erode(fg,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))
    alpha=cv2.GaussianBlur(er.astype(np.float32),(0,0),1.3)
    # colour bleed: fill edge/outside pixels from the eroded interior so semi-transparent edges carry ink, not paper
    inner=cv2.erode(fg,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
    col=cv2.inpaint(img,((1-inner)*255).astype(np.uint8)&cv2.dilate(inner,np.ones((25,25),np.uint8))*255,3,cv2.INPAINT_TELEA) if False else img.copy()
    # cheap bleed: iterative dilation of interior colours
    cur=img.copy(); mask=inner.copy()
    for _ in range(8):
        dil=cv2.dilate(cur*mask[...,None],np.ones((3,3),np.uint8)); dm=cv2.dilate(mask,np.ones((3,3),np.uint8))
        new=(dm==1)&(mask==0); cur[new]=dil[new]; mask=dm
    col=cur
    # trim to bbox
    ys,xs=np.where(alpha>0.02); pad=24
    ya,yb=max(0,ys.min()-pad),min(img.shape[0],ys.max()+pad); xa,xb=max(0,xs.min()-pad),min(img.shape[1],xs.max()+pad)
    rgba=np.dstack([col,(alpha*255).astype(np.uint8)])[ya:yb,xa:xb]
    cv2.imwrite(f'{OUT}/{name}.png',rgba)
    meta[name]={'w':int(xb-xa),'h':int(yb-ya)}
    print(name,rgba.shape,'paper',pc.round())
json.dump(meta,open(f'{OUT}/meta.json','w'))
# debug sheet
def comp(name,bgc,h=900):
    im=cv2.imread(f'{OUT}/{name}.png',cv2.IMREAD_UNCHANGED); s=h/im.shape[0]
    im=cv2.resize(im,(int(im.shape[1]*s),h),interpolation=cv2.INTER_AREA)
    a=im[...,3:4]/255.0; return (im[...,:3]*a+np.array(bgc)*(1-a)).astype(np.uint8)
row1=np.hstack([comp(n,(126,0,230)) for n in ('front','back','profile')]+[comp(n,(40,20,30)) for n in ('ex_sing','ex_pout')])
row2=np.hstack([comp(n,(40,20,30)) for n in ('ex_smirk','ex_prank')]+[comp(n,(126,0,230),900) for n in ('horn','mic','pins','sleeve','tank')])
cv2.imwrite(f'{S}/art/debug1.png',row1); cv2.imwrite(f'{S}/art/debug2.png',row2)
print(row1.shape,row2.shape)
