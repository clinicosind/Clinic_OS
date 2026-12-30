import{chromium}from'playwright';import{spawn}from'child_process';
const[,,a,b,outp]=process.argv;const br=await chromium.launch();const p=await br.newPage({viewport:{width:1920,height:1080}});
p.on('pageerror',e=>{console.log('ERR',e.message)});await p.goto('file://'+process.cwd()+'/film.html');await p.evaluate(()=>Promise.all([...document.fonts].map(f=>f.load())));
const f=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','60','-c:v','mjpeg','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','medium','-crf','15','-threads','2',outp],{stdio:['pipe','inherit','inherit']});
for(let i=+a;i<+b;i++){await p.evaluate(t=>seek(t),i/60);const buf=await p.screenshot({type:'jpeg',quality:96});if(!f.stdin.write(buf))await new Promise(r=>f.stdin.once('drain',r))}
f.stdin.end();await new Promise(r=>f.on('close',r));await br.close();
