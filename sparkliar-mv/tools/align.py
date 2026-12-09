import onnxruntime as ort, numpy as np, soundfile as sf, kaldi_native_fbank as knf, json, re, sys
MD='models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/'
sess = ort.InferenceSession(MD+'model.onnx', providers=['CPUExecutionProvider'])
meta = sess.get_modelmeta().custom_metadata_map
neg_mean = np.array([float(x) for x in meta['neg_mean'].split(',')], dtype=np.float32)
inv_std = np.array([float(x) for x in meta['inv_stddev'].split(',')], dtype=np.float32)
LANG=int(meta['lang_ja']); NOITN=int(meta['without_itn'])
tok2id={}
for line in open(MD+'tokens.txt', encoding='utf-8'):
    p=line.rstrip('\n').rsplit(' ',1)
    if len(p)==2: tok2id[p[0]]=int(p[1])
wav, sr = sf.read(sys.argv[1] if len(sys.argv)>1 else 'audio/vocal_16k.wav', dtype='float32'); assert sr==16000

def feats(x):
    o=knf.FbankOptions(); o.frame_opts.dither=0; o.frame_opts.snip_edges=True; o.frame_opts.samp_freq=16000
    o.frame_opts.window_type='hamming'; o.mel_opts.num_bins=80
    f=knf.OnlineFbank(o); f.accept_waveform(16000,(x*32768).tolist()); f.input_finished()
    F=np.stack([f.get_frame(i) for i in range(f.num_frames_ready)])
    # LFR m=7 n=6
    m,n=7,6
    F=np.concatenate([np.repeat(F[:1],(m-1)//2,axis=0),F],axis=0)
    T=F.shape[0]; out=[]
    i=0
    while i<T:
        if i+m<=T: out.append(F[i:i+m].reshape(-1))
        else:
            fr=F[i:]; pad=np.repeat(F[-1:],m-fr.shape[0],axis=0); out.append(np.concatenate([fr,pad]).reshape(-1))
        i+=n
    X=np.stack(out).astype(np.float32)
    return (X+neg_mean)*inv_std

def logprobs(x):
    X=feats(x)[None]
    lg=sess.run(None,{'x':X,'x_length':np.array([X.shape[1]],dtype=np.int32),'language':np.array([LANG],dtype=np.int32),'text_norm':np.array([NOITN],dtype=np.int32)})[0][0]
    lg=lg[4:]  # drop 4 prompt frames
    lg=lg-lg.max(axis=1,keepdims=True)
    lp=lg-np.log(np.exp(lg).sum(axis=1,keepdims=True))
    return lp

FR=0.06
WIN=20.0; HOP=10.0
dur=len(wav)/16000
nT=int(np.ceil(dur/FR))+2
# lyrics
lines=[]; sec=None
for raw in open('/home/user/tt.github.io/sparkliar-mv/lyrics.txt',encoding='utf-8'):
    raw=raw.rstrip('\n')
    if raw.startswith('## '): sec=raw[3:].strip(); continue
    if not raw or raw.startswith('#'): continue
    lines.append((sec,raw))
# units: (line_idx, display_text, align_text)
units=[]
for li,(sec,raw) in enumerate(lines):
    pos=0
    for m in re.finditer(r'\{([^|}]*)\|([^}]*)\}|(.)', raw):
        if m.group(3) is not None: units.append((li,m.group(3),m.group(3)))
        else: units.append((li,m.group(1),m.group(2)))
PUNCT=set('「」、。？?！! 　―—…・')
seq=[]  # (token_id, unit_index)
missing=set()
for ui,(li,disp,al) in enumerate(units):
    for ch in al:
        if ch in PUNCT: continue
        if ch in tok2id: seq.append((tok2id[ch],ui))
        else: missing.add(ch)
print('missing chars:', missing, 'ntokens', len(seq), 'nunits', len(units), 'nlines', len(lines))
ids=sorted(set([0]+[t for t,_ in seq]))
col={t:i for i,t in enumerate(ids)}
E=np.full((nT,len(ids)),-30.0,dtype=np.float32); filled=np.zeros(nT,bool)
st=0.0
while st<dur:
    en=min(dur,st+WIN)
    lp=logprobs(wav[int(st*16000):int(en*16000)])
    keep0 = st if st==0 else st+ (WIN-HOP)/2
    keep1 = en if en>=dur else st+WIN-(WIN-HOP)/2
    for k in range(lp.shape[0]):
        t=st+k*FR
        if t<keep0-1e-6 or t>=keep1-1e-6: continue
        gi=int(round(t/FR))
        if gi<nT: E[gi]=lp[k][ids]; filled[gi]=True
    st+=HOP
    if en>=dur: break
print('frames filled', filled.sum(), 'of', nT)
E[~filled,0]=0.0
# Viterbi CTC forced alignment
S=[0]
for t,_ in seq: S+= [col[t],0]
S=np.array(S); L=len(S)
NEG=-1e9
dp=np.full((nT,L),NEG,dtype=np.float64); bp=np.zeros((nT,L),dtype=np.int8)
dp[0,0]=E[0,S[0]]; dp[0,1]=E[0,S[1]]
skip_ok=np.zeros(L,bool)
for s in range(2,L):
    if S[s]!=0 and S[s]!=S[s-2]: skip_ok[s]=True
for t in range(1,nT):
    a=dp[t-1]
    b=np.concatenate([[NEG],a[:-1]])
    c=np.concatenate([[NEG,NEG],a[:-2]]); c=np.where(skip_ok,c,NEG)
    stack=np.stack([a,b,c]); k=stack.argmax(axis=0)
    dp[t]=stack[k,np.arange(L)]+E[t,S]; bp[t]=k
s = L-1 if dp[nT-1,L-1]>=dp[nT-1,L-2] else L-2
path=np.zeros(nT,dtype=np.int32)
for t in range(nT-1,-1,-1):
    path[t]=s; s-=int(bp[t,s])
# token frames
tok_start=[None]*len(seq); tok_end=[None]*len(seq); tok_lp=[0]*len(seq)
for t in range(nT):
    s=path[t]
    if s%2==1:
        j=s//2
        if tok_start[j] is None: tok_start[j]=t
        tok_end[j]=t; tok_lp[j]=max(tok_lp[j] if tok_start[j]!=t else -99, float(E[t,S[s]]))
# unit times
ut={}
for j,(tid,ui) in enumerate(seq):
    u=ut.setdefault(ui,{'s':tok_start[j]*FR,'e':(tok_end[j]+1)*FR,'lp':[]})
    u['e']=(tok_end[j]+1)*FR; u['lp'].append(tok_lp[j])
out=[]
for li,(sec,raw) in enumerate(lines):
    us=[]
    for ui,(l,disp,al) in enumerate(units):
        if l!=li: continue
        if ui in ut: us.append({'d':disp,'t':round(ut[ui]['s'],3),'lp':round(float(np.mean(ut[ui]['lp'])),2)})
        else: us.append({'d':disp,'t':None})
    ts=[u['t'] for u in us if u['t'] is not None]
    last=[ui for ui,(l,_,_) in enumerate(units) if l==li and ui in ut][-1]
    out.append({'sec':sec,'text':re.sub(r'\{([^|}]*)\|[^}]*\}',r'\1',raw),'start':round(min(ts),3),'end':round(ut[last]['e'],3),'units':us})
json.dump(out,open(sys.argv[2] if len(sys.argv)>2 else 'audio/align_raw.json','w'),ensure_ascii=False,indent=1)
for o in out:
    lps=[u['lp'] for u in o['units'] if u.get('lp') is not None]
    print(f"{o['start']:7.2f}-{o['end']:7.2f} [{o['sec']:8s}] lp={np.mean(lps):6.2f} min={min(lps):6.2f} {o['text']}")
