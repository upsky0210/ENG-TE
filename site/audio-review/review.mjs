const el = id => document.getElementById(id);
const player = el('player');
const data = await fetch('entries.json').then(response => response.json());
const labels = {auto:'自動核對通過',pending:'待複核',manual:'人工確認',synthetic:'合成發音'};
const rows = new Map(data.rows.map(row => [String(row.id),row]));
const options = (select, items) => select.replaceChildren(...items.map(([value,label]) => new Option(label,value)));

let current;
function show(id) {
  player.pause();
  player.removeAttribute('src');
  player.load();
  current=rows.get(id);
  el('detail').hidden=!current;
  el('message').textContent=current?'':'沒有符合的詞條';
  if(!current)return;
  const r=current;
  history.replaceState(null,'','#'+id);
  el('word').textContent=r.en+'　'+r.zh;
  el('info').textContent=(r.grade===1?'低年級（一、二年級）':r.grade+' 年級')+' · '+r.category+' · ID '+r.id+' · '+labels[r.status];
  el('evidence').textContent=r.evidence || '尚無可採用的辨識結果';
  options(el('source'), [['','選擇錄音'], ...data.sources.filter(n=>Math.floor(n/100)===r.grade).map(n=>[n,n])]);
  el('source').value=r.source ?? '';
  el('start').value=r.start ?? r.context ?? 0;
  el('end').value=r.end ?? (Number(el('start').value)+1);
  el('clip').disabled=!r.clip;
  el('clip').textContent=r.clip?.startsWith('audio/synthetic/')?'播放合成發音':'播放本次切片';
  el('candidate').hidden=!r.originalCandidate;
  el('old').disabled=!r.old;
  el('context').disabled=!r.source;
  update();
}
function filter(id) {
  const query=el('search').value.trim().toLowerCase();
  const items=data.rows.filter(r=>r.grade===Number(el('grade').value) && (el('filter').value==='all'||r.status===el('filter').value) && (r.en.toLowerCase().includes(query)||String(r.id).includes(query)));
  options(el('entry'),items.map(r=>[r.id,r.id+' · '+r.en+' · '+labels[r.status]]));
  if(items.some(r=>String(r.id)===id))el('entry').value=id;
  show(el('entry').value);
}
function update(){
 const num=el('source').value, start=Number(el('start').value), end=Number(el('end').value);
 const valid=num && start>=0 && end>start;
 el('sample').disabled=!valid;
 el('whole').disabled=!num;
 el('command').textContent=valid?'python scripts/approve_audio.py '+[current.id,num,start,end].join(' '):'請選擇錄音並填入起訖秒數。';
}
async function play(url){
 try{player.src=url;player.load();await player.play();el('message').textContent='';}
 catch{el('message').textContent='錄音無法播放，請確認連線或重新選取。';}
}
const sourceUrl=n=>'sources/'+n+'.m4a';
el('old').onclick=()=>play('../'+current.old);
el('clip').onclick=()=>play('../'+current.clip);
el('candidate').onclick=()=>play('../'+current.originalCandidate);
el('context').onclick=()=>{const start=current.start??current.context??0;play(sourceUrl(current.source)+'#t='+Math.max(0,start-1.6)+','+((current.end??start+3)+2));};
el('sample').onclick=()=>play(sourceUrl(el('source').value)+'#t='+el('start').value+','+el('end').value);
el('whole').onclick=()=>play(sourceUrl(el('source').value));
for(const id of ['source','start','end'])el(id).oninput=update;
for(const id of ['grade','search','filter'])el(id).oninput=()=>filter();
el('entry').onchange=()=>show(el('entry').value);
for(const [id,step] of [['prev',-1],['next',1]])el(id).onclick=()=>{
 const s=el('entry');if(s.options.length){s.selectedIndex=Math.max(0,Math.min(s.options.length-1,s.selectedIndex+step));show(s.value);}
};
function openLink(){
  const row=rows.get(location.hash.slice(1));
  el('search').value='';
  if(row)el('grade').value=row.grade;
  el('filter').value=row?'all':'pending';
  filter(row && String(row.id));
}
window.addEventListener('hashchange',openLink);
openLink();
