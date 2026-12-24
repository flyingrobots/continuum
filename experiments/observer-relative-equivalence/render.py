import json,csv
from pathlib import Path
data=[]
for row in list(csv.DictReader(open('runs/results.csv')))[:32]:
    cs=json.load(open('runs/'+row['mask']+'-evidence.json'))['candidates']
    data.append([row['axio'],[c['parameters'] for c in cs]])
Path('The-Missing-Middle.html').write_text("""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>The Missing Middle</title>
<style>
body{background:#101b25;color:#eaf2f4;font:16px/1.5 system-ui;margin:4vh auto;padding:0 5%;max-width:970px}h1{font:clamp(34px,6vw,64px) Georgia;margin:0}small,b{color:#81dfca}small{letter-spacing:2px}section{display:flex;flex-wrap:wrap;gap:7px;margin:22px 0}button{flex:1;min-width:115px;background:#1a2c3b;color:#c6d6dc;border:1px solid #496070;padding:12px 6px;border-radius:8px;font:14px system-ui;cursor:pointer}button[aria-pressed=true]{background:#88e5ce;color:#10242e}strong{display:block;font-size:17px}svg{width:100%;background:#142432;border-radius:10px}p{color:#bdcdd7}#out{font-size:21px;margin:14px 0}footer{border-top:1px solid #496070;padding:18px 0;color:#aabcc9}a{color:#88e5ce}
</style><small>ECHO / RECOVERY LAB</small><h1>The Missing Middle</h1>
<p>Five seconds of history disappeared. Choose whose testimony survives. Each line shows a possible path down the hill.</p>
<section id="buttons"></section><div id="out" aria-live="polite"></div>
<svg id="plot" viewBox="0 0 760 350" role="img" aria-label="Possible distances along the hill by second"></svg>
<p id="desc"></p><footer>Axio M0.2 · Saved decisions for all 32 subsets. Each dot marks a one-second sample. Overlapping tick rates share a curve. Exactness covers this finite model.</footer>
<script>const runs="""+json.dumps(data)+""";
let mask=16;
const keys=['James|Start 5 m','Fable|Kick 2 m/s','Astra|Accel. 2 m/s²','Pip|2 ticks/s','Luna|End 40 m'];
const get=id=>document.getElementById(id);
keys.forEach((k,i)=>{let b=document.createElement('button'),[n,v]=k.split('|');b.innerHTML='<strong>'+n+'</strong>'+v;b.onclick=()=>{mask^=1<<i;draw()};get('buttons').append(b)});
function draw(){
[...get('buttons').children].forEach((b,i)=>b.setAttribute('aria-pressed',!!(mask&1<<i)));
let [label,cs]=runs[mask],paths=[...new Set(cs.map(p=>p.slice(0,3).join(',')))];
get('out').innerHTML='<b>'+label.toUpperCase()+'</b> · '+cs.length+' tick histories · '+paths.length+' trajectories';
let svg='',X=t=>58+t*134,Y=x=>303-x*3.65;
for(let y=0;y<=80;y+=20)svg+='<path stroke="#304657" d="M58 '+Y(y)+'H728"/><text x="10" y="'+(Y(y)+5)+'" fill="#bcced8">'+y+' m</text>';
for(let i=0;i<=5;i++)svg+='<text x="'+(X(i)-8)+'" y="332" fill="#bcced8">'+i+' s</text>';
paths.forEach((key,j)=>{let [x,u,a]=key.split(',').map(Number),col=['#f5be62','#80e6cc','#cb9dff','#92c5fe'][j%4],y=t=>Y(x+u*t+a*t*t/2);
svg+='<path fill="none" stroke="'+col+'" stroke-width="2.5" d="M58 '+y(0)+' Q393 '+Y(x+2.5*u)+' 728 '+y(5)+'"/>';
for(let i=0;i<=5;i++)svg+='<circle fill="'+col+'" cx="'+X(i)+'" cy="'+y(i)+'" r="4"/>'});
get('plot').innerHTML=svg;
get('desc').textContent=label=='exact'?'One tick history survives. Its canonical bytes match the sealed original by digest.':label=='semantic-only'?'One path survives. Both five and ten ticks give identical positions at every whole second. Add Pip to resolve the cadence.':mask===16?'All three paths end at 40 m. Add James to resolve the path, then Pip to resolve the tick rate.':'More than one sequence of positions fits these witnesses. Toggle another witness to narrow the field.'}
draw()</script>""", encoding='utf-8', newline='\n')
