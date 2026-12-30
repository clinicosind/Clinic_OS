import json,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
import soundfile as sf
L=json.load(open('tts/lines.json'));o=np.zeros(int(48000*86.4))
for i,(t,_) in enumerate(L):
    a,sr=sf.read(f'tts/hf_alpha_{i:02d}.wav');a=resample_poly(a,2,1);a=a/np.sqrt((a[np.abs(a)>.02]**2).mean())*.11;k=int(t*48000);o[k:k+len(a)]+=a
wavfile.write('vo.wav',48000,(np.clip(o,-1,1)*32767).astype('int16'))
