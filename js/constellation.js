import {shelfRows} from './taste-genome.js?v=154';

const normal=s=>s.trim().toLowerCase();
function signals(row){
  const values=new Map();
  function add(type,text,weight){
    if(text.trim())values.set(type+'|'+normal(text),{label:type+text,weight});
  }
  for(const g of row.genres)add('',g,2);
  for(const r of row.reviews){
    for(const tag of r.good)add('Liked · ',tag,3);
    for(const tag of r.bad)add('Disliked · ',tag,3);
  }
  return values;
}

// Compare only the selected title against the shelf. Weighted overlap
// keeps a title with a long genre list from winning on tag count alone.
export function neighbours(rows,centre,backlog=false){
  const source=signals(centre),matches=[];
  for(const row of rows){
    if(row===centre||(backlog&&row.status!=='Backlog'))continue;
    const target=signals(row),why=[];
    let shared=0,total=0;
    for(const [k,v] of source){
      total+=v.weight;
      if(target.has(k)){shared+=v.weight;why.push(v.label)}
    }
    if(!shared)continue;
    for(const [k,v] of target)if(!source.has(k))total+=v.weight;
    const gap=row.score==null||centre.score==null?null:Math.abs(row.score-centre.score);
    const strength=shared/total+(gap==null?0:.15*Math.max(0,1-gap/2));
    matches.push({row,why,gap,strength});
  }
  return matches.sort((a,b)=>b.strength-a.strength||b.why.length-a.why.length||a.row.title.localeCompare(b.row.title)).slice(0,6);
}

const graphLink='<p><a href="https://remiuko.github.io/Title-graph-/?v=3" target="_blank" rel="noopener noreferrer"><u>Explore Title Graph ↗</u></a> · Explore manga and manhwa in a separate tab. Your shelf stays here.</p>';

export function renderMap(host){
  const rows=shelfRows().sort((a,b)=>a.title.localeCompare(b.title));
  if(!rows.length){
    host.innerHTML='<h2>Library Constellation</h2><p>Add titles to this shelf to explore their connections.</p>'+graphLink;
    return;
  }
  let centre=rows.find(r=>list[r.i]===host.selected)||
    rows.reduce((a,b)=>(b.score??-1)>(a.score??-1)?b:a);
  host.innerHTML=`<header><h2>Library Constellation</h2>
    <select aria-label="Centre title">${rows.map(r=>`<option value="${r.i}">${esc(r.title)}</option>`).join('')}</select></header>
    <div class="lc-grid"><div class="lc-sky"></div><section>
    <div class="lc-tabs"><button>All titles</button><button>Backlog</button></div>
    <div class="lc-links" aria-live="polite"></div></section></div>
    <details><summary>How connections work</summary><p>Choose a cover to centre it. Open a title using its name. Up to six matches appear clockwise from the top, strongest first. Each shared genre counts twice and each matching praise or criticism counts three times. We divide by the combined weight of all distinct tags and genres. Ratings within two points give a small boost, up to 0.15 for identical scores.</p>${graphLink}</details>`;
  const select=host.querySelector('select'),sky=host.querySelector('.lc-sky');
  const tabs=host.querySelectorAll('.lc-tabs button');
  function draw(){
    host.selected=list[centre.i];
    select.value=centre.i;
    tabs.forEach((b,i)=>b.setAttribute('aria-pressed',Boolean(i)===!!host.backlog));
    const matches=neighbours(rows,centre,host.backlog);
    const points=matches.map((m,i)=>{
      const a=i*2*Math.PI/matches.length;
      return [50+38*Math.sin(a),50-35*Math.cos(a)];
    });
    const node=(r,[x,y],i)=>`<button class="lc-node" style="left:${x}%;top:${y}%" data-index="${r.i}" aria-label="${i?'Centre':'Open'} ${esc(r.title)}" title="${esc(r.title)}">
      <span>${esc(r.title.slice(0,1))}</span>${i?`<b>${i}</b>`:''}</button>`;
    sky.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="24"/><circle cx="50" cy="50" r="43"/>
      ${points.map(([x,y])=>`<line x1="50" y1="50" x2="${x}" y2="${y}"/>`).join('')}</svg>
      ${node(centre,[50,50],0)}${matches.map((m,i)=>node(m.row,points[i],i+1)).join('')}`;
    for(const button of sky.querySelectorAll('button')){
      const src=thumb(list[button.dataset.index]);
      if(src){
        const img=new Image();
        img.alt='';img.decoding='async';img.src=src;
        button.firstElementChild.replaceChildren(img);
      }
    }
    const link=r=>`<a href="#t-${r.i}">${esc(r.title)}</a>`;
    host.querySelector('.lc-links').innerHTML=`<h3>${link(centre)}</h3>
      ${matches.map(({row,why,gap},i)=>`<div><button data-index="${row.i}" aria-label="Centre ${esc(row.title)}">${i+1}</button>
      <div>${link(row)}<small>${esc(why.join(' · '))}${gap!=null?` · ★ ${centre.score.toFixed(1)} vs ${row.score.toFixed(1)}`:''}</small></div></div>`).join('')||
      `<p>No shared genres or review tags ${host.backlog?'in your backlog':'on this shelf'}. Try another title or add genres.</p>`}`;
  }
  select.onchange=()=>{centre=rows.find(r=>r.i===+select.value);draw()};
  tabs.forEach((b,i)=>b.onclick=()=>{host.backlog=!!i;draw()});
  host.onclick=e=>{
    const b=e.target.closest('button[data-index]');
    if(!b)return;
    if(+b.dataset.index===centre.i){location.hash='t-'+centre.i;return}
    centre=rows.find(r=>r.i===+b.dataset.index);
    draw();
    sky.querySelector('button').focus({preventScroll:true});
  };
  draw();
}
