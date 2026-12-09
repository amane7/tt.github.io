"""align_raw.json + stems -> src/data/timing.js (lyric char times, beat grid, audio envelopes)"""
import librosa, numpy as np, json, sys, re
S=sys.argv[1]  # scratch dir holding audio/
al=json.load(open(f'{S}/audio/align_raw.json'))
sr=22050
voc,_=librosa.load(f'{S}/audio/stem0.wav', sr=sr, mono=True)
ins,_=librosa.load(f'{S}/audio/stem1.wav', sr=sr, mono=True)
mix,_=librosa.load(f'{S}/audio/song_44k.wav', sr=sr, mono=True)
BPM=130.0; BEAT=60/BPM; BEAT0=0.035; BAR0=BEAT0+BEAT; DUR=len(mix)/sr
CTC_LAG=0.10   # CTC emission lags the acoustic onset by ~0.1s
hop=110
vr=librosa.feature.rms(y=voc, frame_length=512, hop_length=hop)[0]; vt=np.arange(len(vr))*hop/sr
thr=0.10*np.percentile(vr,95)
PUNCT=set('「」、。？?！! 　―—…・')
lines=[]
for i,o in enumerate(al):
    chars=[]
    us=o['units']
    # times for timed units; multi-char units spread evenly to next timed unit (cap 0.16s/char)
    timed=[(k,u['t']-CTC_LAG) for k,u in enumerate(us) if u['t'] is not None]
    nxt_line = al[i+1]['start']-CTC_LAG if i+1<len(al) else DUR
    for idx,(k,t) in enumerate(timed):
        d=us[k]['d']
        tn = timed[idx+1][1] if idx+1<len(timed) else min(t+0.6, nxt_line)
        n=len(d)
        step=min((tn-t)/n, 0.16 if n>1 else 9) if n>1 else 0
        if d.isascii() and n>1: step=min((tn-t)/n,0.09)
        for j,ch in enumerate(d): chars.append([ch, round(t+j*step,3), k])
    # insert punctuation / spaces with neighbour time
    out=[]; ci=0
    tmap={}
    for c,t,k in chars: tmap.setdefault(k,[]).append((c,t))
    last_t=timed[0][1]
    for k,u in enumerate(us):
        if u['t'] is None:
            # opening bracket takes the time of the following unit
            nt=next((tt for kk,tt in timed if kk>k), last_t)
            t = nt if u['d'] in '「' else last_t
            out.append([u['d'], round(t,3)])
        else:
            for c,t in tmap[k]: out.append([c,t]); last_t=t
    start=out[0][1]
    # voice end: after last char, follow vocal envelope until it drops
    lt=max(t for _,t in out)+CTC_LAG
    j=int(lt*sr/hop); lim=int((nxt_line+CTC_LAG-0.02)*sr/hop); q=0
    while j<min(lim,len(vr)-1):
        if vr[j]<thr:
            q+=1
            if q>12: break
        else: q=0
        j+=1
    end=max(vt[j]-q*hop/sr, lt+0.12)
    lines.append({'i':i,'sec':o['sec'],'text':o['text'],'start':round(start,3),'end':round(float(end),3),'chars':out})
# envelopes @60Hz
FPS=60; n=int(DUR*FPS)+1
def env(y, fl=1024):
    r=librosa.feature.rms(y=y, frame_length=fl, hop_length=128)[0]; t=np.arange(len(r))*128/sr
    return np.interp(np.arange(n)/FPS, t, r)
St=np.abs(librosa.stft(ins, n_fft=1024, hop_length=128)); f=librosa.fft_frequencies(sr=sr,n_fft=1024); st=np.arange(St.shape[1])*128/sr
def band(lo,hi): return np.interp(np.arange(n)/FPS, st, St[(f>=lo)&(f<hi)].mean(axis=0))
def norm(x,p=99.5): x=x/np.percentile(x,p); return np.clip(x,0,1.5)
E={'voc':norm(env(voc)),'mix':norm(env(mix)),'low':norm(band(20,140)),'mid':norm(band(200,2000)),'hi':norm(band(5000,11000))}
# onsets (instrumental): low-band kicks & broadband hits
def onsets(x, delta):
    o=librosa.onset.onset_strength(S=librosa.amplitude_to_db(x[None,:]+1e-6), sr=sr, hop_length=128)
    pk=librosa.util.peak_pick(o, pre_max=6, post_max=6, pre_avg=20, post_avg=20, delta=delta, wait=14)
    return [[round(float(st[p]),3), round(float(o[p]),2)] for p in pk]
kick=onsets(St[(f>=30)&(f<120)].sum(axis=0), 4.0)
snare=onsets(St[(f>=1500)&(f<7000)].sum(axis=0), 3.0)
# per-bar energy
nbar=int((DUR-BAR0)/(4*BEAT))+1
bars=[]
for k in range(nbar):
    a=BAR0+k*4*BEAT; m=(np.arange(n)/FPS>=a)&(np.arange(n)/FPS<a+4*BEAT)
    bars.append([round(float(E['low'][m].mean()),3), round(float(E['hi'][m].mean()),3), round(float(E['voc'][m].mean()),3)])
data={'bpm':BPM,'beat':BEAT,'beat0':BEAT0,'bar0':BAR0,'dur':DUR,'fps_env':FPS,'lines':lines,
      'env':{k:[round(float(v),3) for v in E[k]] for k in E},'kick':kick,'snare':snare,'bars':bars}
open(sys.argv[2],'w',encoding='utf-8').write('window.TIMING='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
for l in lines: print(f"{l['i']:2d} {l['start']:7.2f}-{l['end']:7.2f} {l['text']}")
print('kicks',len(kick),'snares',len(snare),'bars',nbar)
