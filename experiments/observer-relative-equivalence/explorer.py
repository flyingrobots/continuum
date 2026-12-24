from pathlib import Path
import json
data=[]
for m in range(32):
    rows=json.load(open(f'runs/{m:02}-evidence.json'))['candidates']
    data.append([c['parameters'] for c in rows])
Path('Kitten-Optics.html').write_text("""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Kitten optics</title><style>
body{background:#121925;color:#e5edf9;font:16px system-ui;margin:4vh auto;max-width:980px;padding:0 4%}h1{font:42px Georgia}button{background:#27364b;color:white;padding:12px;border-radius:8px;border:1px solid #52637a;margin:3px;cursor:pointer}button[aria-pressed=true]{background:#95e7d1;color:#123}td,th{padding:10px;text-align:center}table{width:100%;font-size:14px;border-spacing:3px}td{border-radius:6px}small{color:#9dded6}section{overflow:auto}p{line-height:1.5}</style>
<small>CONTINUUM / THE MISSING MIDDLE</small><h1>One ball, five optics</h1>
<p>Toggle the testimony that survives. All five observers compare the same remaining histories. Matching group numbers within a column mean the observer cannot tell those rows apart.</p>
<div id="controls"></div><h3 id="summary"></h3><section id="grid"></section>
<p>Read the columns independently. James samples every second. Astra sees the entire trace. Try adding James, then Pip, to Luna’s testimony.</p>
<script>const data="""+json.dumps(data)+""";
const el=id=>document.getElementById(id);let mask=16;
['James · start','Fable · kick','Astra · law','Pip · rate','Luna · end'].forEach((x,i)=>{let b=document.createElement('button');b.textContent=x;b.onclick=()=>{mask^=1<<i;draw()};el('controls').append(b)});
function draw(){
[...el('controls').children].forEach((b,i)=>b.setAttribute('aria-pressed',!!(mask&1<<i)));
const r=data[mask], maps=Array.from({length:5},()=>new Map());
let body=r.map(([x,u,a,f],i)=>{let p=[1,2,3,4,5].map(t=>x+u*t+a*t*t/2);
return '<tr><th>'+[x,u,a,f].join(' · ')+'</th>'+[p[4],p.join(','),u+5*a,f,i].map((v,j)=>{let map=maps[j];if(!map.has(v))map.set(v,map.size+1);let k=map.get(v);return '<td style="background:hsl('+(k*83%360)+' 38% 28%)">G'+k+'<br>'+(j===4?'trace '+(i+1):v)+'</td>'}).join('')+'</tr>'}).join('');
el('summary').textContent=r.length+' histories · mask '+mask;
el('grid').innerHTML='<table><tr><th>x · v · a · Hz</th>'+['Luna / end','James / path','Fable / velocity','Pip / Hz','Astra / ticks'].map((n,j)=>'<th>'+n+'<br>'+maps[j].size+' groups</th>').join('')+'</tr>'+body+'</table>'}
draw()</script>""", encoding='utf-8', newline='\n')
