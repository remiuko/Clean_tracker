// Keep every title equally represented, including long series with many reviews.
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
const key=s=>s.trim().toLowerCase();
export function profile(rows,log){
  const groups=new Map(),byId=new Map(),tags={good:new Map(),bad:new Map()};
  const clashes=[],ratings=[];
  let reviews=0;
  for(const row of rows){
    byId.set(row.id,byId.has(row.id)?null:row);
    if(row.score!=null)ratings.push(row.score);
    for(const name of row.genres){
      const k=key(name);
      if(!groups.has(k))groups.set(k,{name,titles:new Set(),picks:[],wins:0});
      if(row.score!=null)groups.get(k).titles.add(row);
    }
    for(const review of row.reviews){
      reviews++;
      for(const side of ['good','bad'])for(const name of review[side]){
        const k=key(name);
        if(!tags[side].has(k))tags[side].set(k,{name,titles:new Set()});
        tags[side].get(k).titles.add(row);
      }
    }
  }
  for(const match of log){
    if(!['A','B'].includes(match.outcome))continue;
    const a=byId.get(match.aId),b=byId.get(match.bId);
    if(!a||!b||a===b)continue;
    const first=match.outcome==='A';
    const winner=first?a:b,loser=first?b:a;
    const win=first?match.scoreA:match.scoreB,loss=first?match.scoreB:match.scoreA;
    const duel={winner,loser,win,loss,pillar:match.pillar};
    clashes.push(duel);
    // Shared genres offer no information about which genre was preferred.
    const wins=new Set(winner.genres.map(key)),losses=new Set(loser.genres.map(key));
    for(const k of new Set([...wins,...losses])){
      if(wins.has(k)&&losses.has(k))continue;
      const group=groups.get(k);
      group.picks.push(duel);
      if(wins.has(k))group.wins++;
    }
  }
  const baseline=mean(ratings);
  const genres=[...groups.values()].filter(g=>g.titles.size>=2);
  for(const g of genres){
    g.average=mean([...g.titles].map(t=>t.score));
    // Three baseline observations soften small samples. Clash can move
    // the result by at most half a point, with four neutral observations.
    g.lift=(g.average-baseline)*g.titles.size/(g.titles.size+3);
    g.bonus=(g.wins-g.picks.length/2)/(g.picks.length+4);
    g.affinity=g.lift+g.bonus;
  }
  genres.sort((a,b)=>b.affinity-a.affinity||b.titles.size-a.titles.size);
  const picks=[];
  for(const row of rows){
    if(row.status!=='Backlog'||row.score!=null)continue;
    const matches=[...new Set(row.genres.map(key))].map(k=>groups.get(k)).filter(g=>g?.affinity!=null);
    const fit=mean(matches.map(g=>g.affinity));
    if(fit>.05)picks.push({row,fit,reasons:matches.filter(g=>g.affinity>0).sort((a,b)=>b.affinity-a.affinity)});
  }
  const recurring=side=>[...tags[side].values()].filter(t=>t.titles.size>=2).sort((a,b)=>b.titles.size-a.titles.size);
  return {baseline,rated:ratings.length,reviews,genres,clashes,good:recurring('good'),bad:recurring('bad'),
    picks:picks.sort((a,b)=>b.fit-a.fit).slice(0,3)};
}

export function shelfRows(){
  const rows=[];
  list.forEach((m,i)=>{
    if(!TRK.ok(m))return;
    const reviews=revs(m);
    const score=avg(m)??mean(reviews.map(avg).filter(Number.isFinite));
    rows.push({i,id:ARENA.tasteId(m),title:m.title,genres:GS(m),status:m.status,reviews,score});
  });
  return rows;
}

export function renderGenome(host){
  const p=profile(shelfRows(),ARENA.export().log);
  const link=r=>`<a href="${titleLink(list[r.i])}">${esc(r.title)}</a>`;
  const signed=n=>(n>0?'+':'')+n.toFixed(2);
  const empty=s=>`<p class="tg-muted">${s}</p>`;
  const titles=set=>[...set].map(r=>`<div>${link(r)} <small>${r.score==null?'':r.score.toFixed(2)}</small></div>`).join('');
  const duel=d=>`<li>${link(d.winner)} over ${link(d.loser)}<small>${esc(CN[d.pillar]||'Clash')} · ${esc(d.win)} vs ${esc(d.loss)}</small></li>`;
  const genre=g=>{
    const n=g.picks.length;
    const size=Math.min(50,Math.abs(g.affinity)*25);
    return `<details><summary><span>${esc(g.name)} <small>· ${g.titles.size}</small></span>
      <i class="tg-axis"><i style="width:${size}%;left:${g.affinity<0?50-size:50}%"></i></i>
      <b>${signed(g.affinity)}</b></summary>
      <div class="tg-proof"><p>Average ${g.average.toFixed(2)}/10 · adjusted difference ${signed(g.lift)}</p>
      ${titles(g.titles)}
      ${n?`<details><summary>Clash · ${g.wins} of ${n} won (${signed(g.bonus)})</summary><ul>${g.picks.map(duel).join('')}</ul></details>`:''}</div></details>`;
  };
  const tags=side=>p[side].map(t=>`<details><summary><span>${esc(t.name)}</span><b>${t.titles.size}</b></summary><div class="tg-proof">${titles(t.titles)}</div></details>`).join('')||empty('Tag the same point in two different titles to see it here.');
  const surprises=p.clashes.filter(d=>d.win<d.loss).reverse();
  const follow=p.picks.map(({row,reasons})=>`<li>${link(row)}<small>${reasons.map(g=>esc(g.name)).join(' · ')}</small></li>`).join('');
  const opened=new Set([...host.querySelectorAll('details[open]')].map(d=>d.firstElementChild.textContent));
  host.innerHTML=`<section class="tg-head">
    <div><small>${esc(TRK.name()||'All shelves')}</small><h2>Taste Genome</h2></div>
    <div class="tg-stats">${[[p.rated,'Rated'],[p.reviews,'Reviews'],[p.clashes.length,'Clash picks'],[p.baseline?.toFixed(2)??'—','Average']].map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
    </section>
    <div class="tg-grid"><div>
    <section><h3>Genre preferences</h3>
    ${empty('Above or below your usual score, adjusted for sample size and Clash picks. Select a genre to see the evidence.')}
    ${p.genres.map(genre).join('')||empty('Rate at least two titles in the same genre to start comparing.')}
    <details class="tg-method"><summary>How it works</summary>
    <p>Each title has one vote. We use its current rating or the average of its scored reviews when no rating is set. For each genre we add three ratings equal to your shelf average to soften small samples.</p>
    <p>Each Clash win adds half a point and each loss subtracts half a point, divided by the number of decisions plus four. Only matches where one title has the genre count. Draws and skips are excluded. The bar extends to two points on each side of zero.</p></details></section>
    <section><h3>From your backlog</h3>${follow?empty('Unrated titles ranked by average preference across known genres. Each suggestion lists the genres that helped it rank.')+'<ul>'+follow+'</ul>':empty('Add unrated backlog titles with genres you tend to score above average.')}</section>
    </div><div>
    <section><h3>Review patterns</h3>${empty('Counts show distinct titles with the same review tag.')}
    <h4>What you praise</h4>${tags('good')}<h4>What you criticise</h4>${tags('bad')}</section>
    <section><h3>When Clash disagrees</h3>
    ${p.clashes.length?empty('You chose the lower category score in '+surprises.length+' of '+p.clashes.length+(p.clashes.length===1?' decision':' decisions')+'. Scores reflect the time of each match.'):empty('Make a choice in Face-Off to compare your picks with your ratings.')}
    ${surprises.length?'<ul>'+surprises.slice(0,4).map(duel).join('')+'</ul>':''}
    ${surprises.length>4?'<details><summary>Show '+(surprises.length-4)+' more</summary><ul>'+surprises.slice(4).map(duel).join('')+'</ul></details>':''}</section>
    </div></div>`;
  for(const d of host.querySelectorAll('details'))d.open=opened.has(d.firstElementChild.textContent);
}
