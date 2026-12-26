const $=id=>document.getElementById(id);
const NAMES={healthy:'None found',low_lubrication:'Low bearing lubrication',severe_low_lubrication:'Severely low bearing lubrication',outer_ring_crack:'Cracked bearing outer ring',voltage_imbalance:'Voltage imbalance',broken_rotor_bar:'Broken rotor bar'};
const LEN=125, STEP=16; // 2 s at 62.5 Hz, 16 ms apart
const model=new EdgeImpulseClassifier();
function set(id,text,col){$(id).querySelector('b').textContent=text;$(id).style.borderLeftColor=col||'#9aa8b3'}
function moving(w){ // RMS of one window, gravity removed
  let p=0;
  for(let k=0;k<3;k++){const a=w.map(r=>r[k]),m=a.reduce((s,x)=>s+x,0)/a.length;p+=a.reduce((s,x)=>s+(x-m)**2,0)/a.length;}
  return Math.sqrt(p)>=0.08;
}
function scores(w){const o={};model.classify(w.flat()).results.forEach(r=>o[r.label]=r.value);return o}
function show(list){ // list of score objects; empty means no vibration
  if(!list.length){set('a','Stopped or no vibration');set('b','Not checked');set('c','Not checked');return}
  const avg=Object.keys(list[0]).map(k=>[k,list.reduce((s,o)=>s+o[k],0)/list.length]).sort((a,b)=>b[1]-a[1]);
  const [label,v]=avg[0], sure=v>=0.6, ok=label==='healthy';
  const col=!sure?'#d98e04':ok?'#2e8b57':'#c73a32';
  set('a','Running (vibration detected)','#2e8b57');
  set('b',!sure?'Not sure':ok?'Looks healthy':'Possible damage or fault',col);
  set('c',(!sure?'Unclear, closest: ':'')+(NAMES[label]||label)+' ('+Math.round(v*100)+'%)',col);
}
let buf=[],recent=[],timer=null,last=null;
const onMotion=e=>{const a=e.accelerationIncludingGravity;if(a&&a.x!=null)last=[a.x,a.y,a.z]};
function stop(){clearInterval(timer);timer=null;removeEventListener('devicemotion',onMotion);$('live').textContent='Start live check'}
async function start(){
  try{
    if(!window.DeviceMotionEvent)throw Error('No motion sensor on this device.');
    if(DeviceMotionEvent.requestPermission&&await DeviceMotionEvent.requestPermission()!=='granted')throw Error('Motion permission denied.');
    buf=[];recent=[];last=null;let waited=0;
    addEventListener('devicemotion',onMotion);
    $('live').textContent='Stop';$('msg').textContent='Sampling...';
    timer=setInterval(()=>{
      if(!last){if(++waited>200){stop();$('msg').textContent='No sensor readings. Use a phone and an https link.'}return}
      buf.push(last);
      if(buf.length<LEN)return;
      if(moving(buf)){recent.push(scores(buf));recent=recent.slice(-5)}else recent=[];
      show(recent);buf=[];$('msg').textContent='Live: updating every 2 seconds.';
    },STEP);
  }catch(err){$('msg').textContent=err.message}
}
$('live').onclick=()=>timer?stop():start();
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;if(timer)stop();
  try{
    const lines=(await f.text()).trim().split(/\r?\n/);
    if(!lines[0].startsWith('timestamp,accX')||+lines[2].split(',')[0]!==STEP)throw Error('Choose a file from the Edge Impulse testing folder.');
    const rows=lines.slice(1).map(l=>l.split(',').slice(1).map(Number)),list=[];
    for(let s=0;s+LEN<=rows.length;s+=LEN){const w=rows.slice(s,s+LEN);if(moving(w))list.push(scores(w))}
    show(list);$('msg').textContent='File checked: '+f.name;
  }catch(err){$('msg').textContent=err.message}
  e.target.value='';
};
model.init().then(()=>{$('live').disabled=false;$('msg').textContent='Model ready.'}).catch(err=>$('msg').textContent='Model failed to load: '+err);
if(location.protocol==='https:'&&window.QRCode)new QRCode($('qr'),{text:location.href,width:180,height:180});
