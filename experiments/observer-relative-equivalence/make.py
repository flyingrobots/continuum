import csv,json
rows=list(csv.reader(open('matrix.csv')))[1:]
data=[[int(x[i]) for i in (4,5,6,9)] for x in rows]
open('Optic-Composition.html','w',encoding='utf-8',newline='\n').write("""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Collective sight</title><style>
body{margin:3vh auto;max-width:1080px;padding:0 3%;font:16px system-ui;background:#0c1822;color:#eef3ec}h1{font:44px Georgia;margin:8px 0}small,b{color:#7fdec5}main{display:grid;grid-template-columns:1.4fr 1fr;gap:25px}#grid{display:grid;grid-template-columns:repeat(32,1fr);gap:2px}#grid button{padding:0;border:0;aspect-ratio:1;border-radius:2px}button{cursor:pointer;background:#203647;color:white;border:1px solid #496073;border-radius:5px;padding:7px;margin:2px}#grid button{margin:0}button[aria-pressed=true]{background:#8bdcc8;color:#102333}#grid button:focus,#grid button:hover,#grid button.active{outline:2px solid white;z-index:2}p{line-height:1.45}section{background:#162737;padding:18px;border-radius:10px}strong{font-size:24px} @media(max-width:760px){main{display:flex;flex-direction:column-reverse}}
</style><small>CONTINUUM / THE MISSING MIDDLE</small><h1>What can we see together?</h1>
<p>Each row fixes the surviving testimony. Each column changes whose readings we combine. Both masks run from 0 to 31. Select any cell or toggle a Kitten.</p>
<main><div><div id="grid"></div><p><span style="color:#f6ba55">■ Minimal team</span> · <b>■ Unique with redundancy</b> · <span style="color:#879bb8">■ Already unique</span> · <span style="color:#b47384">■ Ambiguous</span></p></div>
<section><small id="position"></small><p>Surviving testimony</p><div id="w"></div><p>Combined optics</p><div id="o"></div><p id="summary"></p><div id="detail"></div><hr><p>Examples</p><button onclick="draw(0,9)">James + Pip</button><button onclick="draw(0,26)">Three required</button><button onclick="draw(8,18)">Cadence known</button></section></main>
<script>const D="""+json.dumps(data)+""";
const names=['James','Fable','Astra','Pip','Luna'],el=id=>document.getElementById(id);
let W=0,O=9;
const cells=D.map(([n,k,r,m],i)=>{let b=document.createElement('button');b.style.background=n===1?'#879bb8':m?'#f6ba55':r===1?'#65c6ab':'#884c63';b.title='Witnesses '+(i>>5)+' / optics '+(i%32)+' · '+r+' remaining';b.setAttribute('aria-label',b.title);b.onclick=()=>draw(i>>5,i%32);el('grid').append(b);return b});
// Build each toggle once. Rebuilding them in draw() would drop keyboard focus.
const toggles=['w','o'].map(id=>names.map((name,i)=>{let b=document.createElement('button');b.textContent=name+' · '+(id=='w'?['start','kick','law','rate','end']:['path','velocity','trace','rate','end'])[i];b.onclick=()=>id=='w'?draw(W^1<<i,O):draw(W,O^1<<i);el(id).append(b);return b}));
function draw(w,o){cells[32*W+O].className='';W=w;O=o;cells[32*w+o].className='active';
const [n,k,r,m]=D[32*w+o];el('position').textContent='ROW '+w+' / COLUMN '+o;
toggles.forEach((row,t)=>row.forEach((b,i)=>b.setAttribute('aria-pressed',!!([w,o][t]&1<<i))));
el('summary').innerHTML='<strong>'+r+' of '+n+' left</strong><br>'+k+' distinguishable groups. '+(n===1?'Testimony alone suffices.':m?'Every selected optic is necessary.':r===1?'Unique, with redundancy.':'Multiple histories fit.');
el('detail').innerHTML=names.map((name,i)=>o&1<<i?'<p>Without '+name+': <b>'+D[32*w+(o^1<<i)][2]+' left</b></p>':'').join('')}
draw(0,9)</script>""")
