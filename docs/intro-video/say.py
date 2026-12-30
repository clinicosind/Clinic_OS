import json,sys,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
L=[(0.7,"The last patient left at eight forty."),(5.3,"So why are you still here?"),
(9.8,"Visits not billed. Sessions missed. Calls that nobody made."),
(15.0,"It adds up. Put in your own numbers, and see what your clinic misses every month."),
(24.8,"Meet Saarthi. Your whole clinic day, in one list."),
(29.3,"Everything still open is right here. Press one button, and it's done."),
(38.8,"Make the bill before they leave. They scan, and the money goes straight to your clinic."),
(46.0,"Two patients can't get the same slot. Saarthi stops it, and shows the next free time."),
(53.2,"The doctor writes the note, and signs it. After that, nobody can change it."),
(60.4,"Laser, session three of six. If a patient is late for the next one, you will know."),
(67.6,"Use it in English, or in Hindi."),
(72.6,"And when the list is empty, go home."),
(79.8,"Saarthi Clinic, O S. Finish the day, with nothing forgotten.")]
v=sys.argv[1]; sp=float(sys.argv[2])
out=[]
for i,(t,x) in enumerate(L):
    a,sr=k.create(x.replace('Saarthi','Saarthee'),voice=v,speed=sp,lang='en-gb' if v[0]=='b' else 'en-us')
    sf.write(f'{v}_{i:02d}.wav',a,sr); out.append((t,round(t+len(a)/sr,2),x[:30]))
json.dump(L,open('lines.json','w'))
print(v,*out,sep='\n')
