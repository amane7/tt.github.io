import sherpa_onnx, soundfile as sf, numpy as np, time
samples, sr = sf.read('audio/song_44k.wav', dtype='float32', always_2d=True)
samples = np.ascontiguousarray(samples.T)
print(samples.shape, sr)
cfg = sherpa_onnx.OfflineSourceSeparationConfig(
    model=sherpa_onnx.OfflineSourceSeparationModelConfig(
        uvr=sherpa_onnx.OfflineSourceSeparationUvrModelConfig(model='models/uvr_voc_ft.onnx'),
        num_threads=4, debug=False, provider='cpu'))
assert cfg.validate()
sp = sherpa_onnx.OfflineSourceSeparation(cfg)
t=time.time()
out = sp.process(sample_rate=sr, samples=samples)
print('took', time.time()-t, 'stems', len(out.stems), out.sample_rate)
for i, st in enumerate(out.stems):
    d = np.array(st.data)
    print(i, d.shape, float(np.abs(d).mean()))
    sf.write(f'audio/stem{i}.wav', d.T, out.sample_rate)
