"""Real-ESRGAN (anime 6B) で RGB 画像を4倍に拡大する（任意。torch が必要）。  python3 upscale.py in.png out.png model.pth"""
import torch, torch.nn as nn, torch.nn.functional as F, numpy as np, sys, time
from PIL import Image
class RDB(nn.Module):
    def __init__(s, nf=64, gc=32):
        super().__init__()
        s.conv1=nn.Conv2d(nf,gc,3,1,1); s.conv2=nn.Conv2d(nf+gc,gc,3,1,1); s.conv3=nn.Conv2d(nf+2*gc,gc,3,1,1)
        s.conv4=nn.Conv2d(nf+3*gc,gc,3,1,1); s.conv5=nn.Conv2d(nf+4*gc,nf,3,1,1); s.l=nn.LeakyReLU(0.2,True)
    def forward(s,x):
        x1=s.l(s.conv1(x)); x2=s.l(s.conv2(torch.cat((x,x1),1))); x3=s.l(s.conv3(torch.cat((x,x1,x2),1)))
        x4=s.l(s.conv4(torch.cat((x,x1,x2,x3),1))); x5=s.conv5(torch.cat((x,x1,x2,x3,x4),1)); return x5*0.2+x
class RRDB(nn.Module):
    def __init__(s): super().__init__(); s.rdb1=RDB(); s.rdb2=RDB(); s.rdb3=RDB()
    def forward(s,x): return s.rdb3(s.rdb2(s.rdb1(x)))*0.2+x
class Net(nn.Module):
    def __init__(s, nb=6):
        super().__init__()
        s.conv_first=nn.Conv2d(3,64,3,1,1); s.body=nn.Sequential(*[RRDB() for _ in range(nb)]); s.conv_body=nn.Conv2d(64,64,3,1,1)
        s.conv_up1=nn.Conv2d(64,64,3,1,1); s.conv_up2=nn.Conv2d(64,64,3,1,1); s.conv_hr=nn.Conv2d(64,64,3,1,1); s.conv_last=nn.Conv2d(64,3,3,1,1); s.l=nn.LeakyReLU(0.2,True)
    def forward(s,x):
        f=s.conv_first(x); f=f+s.conv_body(s.body(f))
        f=s.l(s.conv_up1(F.interpolate(f,scale_factor=2,mode='nearest'))); f=s.l(s.conv_up2(F.interpolate(f,scale_factor=2,mode='nearest')))
        return s.conv_last(s.l(s.conv_hr(f)))
torch.set_num_threads(4)
net=Net(); sd=torch.load(sys.argv[3] if len(sys.argv)>3 else 'models/RealESRGAN_x4plus_anime_6B.pth',map_location='cpu'); sd=sd.get('params_ema',sd.get('params',sd)); net.load_state_dict(sd,strict=True); net.eval()
src=sys.argv[1]; dst=sys.argv[2]
im=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)/255
H,W,_=im.shape; T=200; P=12
out=np.zeros((H*4,W*4,3),np.float32)
x=torch.from_numpy(im).permute(2,0,1)[None]
t0=time.time(); n=0; tot=((H+T-1)//T)*((W+T-1)//T)
with torch.no_grad():
    for y0 in range(0,H,T):
        for x0 in range(0,W,T):
            ya,yb=max(0,y0-P),min(H,y0+T+P); xa,xb=max(0,x0-P),min(W,x0+T+P)
            o=net(x[:,:,ya:yb,xa:xb])[0].clamp(0,1).permute(1,2,0).numpy()
            oy=(y0-ya)*4; ox=(x0-xa)*4; h=min(T,H-y0)*4; w=min(T,W-x0)*4
            out[y0*4:y0*4+h, x0*4:x0*4+w]=o[oy:oy+h, ox:ox+w]
            n+=1
            if n%5==0: print(f'{n}/{tot} {time.time()-t0:.0f}s',flush=True)
Image.fromarray((out*255+0.5).astype(np.uint8)).save(dst)
print('done',time.time()-t0)
