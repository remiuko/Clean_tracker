import {fingerprint,compare,width,height} from './visual-dna.js?v=151';

const cache=new WeakMap();
const hasArt=m=>hasCover(m.cover);
const source=m=>{const small=m.cover+'_th'+thSize();return hasCover(small)?small:m.cover};

export async function findSimilar(reference){
  if(!list.includes(reference)||!hasArt(reference)||document.querySelector('#visualSearch'))return;
  const dialog=document.createElement('dialog');
  dialog.id='visualSearch';
  dialog.setAttribute('aria-labelledby','visualTitle');
  dialog.innerHTML=`<header><h3 id="visualTitle">Visual DNA</h3><button aria-label="Close" class="vs-close">×</button></header>
    <div class="vs-body">
      <div class="vs-reference"><img alt=""><div><small>Similar to</small><strong></strong><div class="vs-strip"></div></div></div>
      <div role="group" aria-label="Compare by" class="vs-modes">
        <button data-mode="overall" aria-pressed="true">Overall</button>
        <button data-mode="colour" aria-pressed="false">Colour</button>
        <button data-mode="composition" aria-pressed="false">Composition</button>
      </div>
      <small class="vs-hint"></small>
      <div class="vs-progress" role="status">Reading cover…</div>
      <div class="vs-results"></div>
    </div>`;
  const get=s=>dialog.querySelector(s);
  const results=get('.vs-results'),progress=get('.vs-progress');
  get('.vs-reference img').dataset.cover=source(reference);
  get('.vs-reference strong').textContent=reference.title;
  const rows=[],others=scopedList().filter(m=>m!==reference&&hasArt(m));
  let mode='overall',worker,pending,skipped=0;
  function stop(){
    worker?.terminate();worker=null;pending?.(null);
  }
  const close=()=>dialog.close();
  dialog.addEventListener('close',()=>{
    stop();dialog.remove();window.removeEventListener('hashchange',close);
  },{once:true});
  get('.vs-close').onclick=close;
  window.addEventListener('hashchange',close);
  document.body.append(dialog);
  dialog.showModal();

  function paint(){
    get('.vs-hint').textContent={
      overall:'Similarity combines colour, lighting and composition.',
      colour:'Compares the mix of hues and lightness across the cover.',
      composition:'Compares the placement of light, shadow and detail.'
    }[mode];
    results.replaceChildren();
    rows.sort((a,b)=>b.scores[mode]-a.scores[mode]);
    for(const {m,scores} of rows.slice(0,12)){
      const button=document.createElement('button');
      button.innerHTML='<img alt=""><span></span><b></b>';
      button.querySelector('img').dataset.cover=source(m);
      button.querySelector('span').textContent=m.title;
      button.querySelector('b').textContent=Math.round(100*scores[mode])+'%';
      button.onclick=()=>{
        const i=list.indexOf(m);
        close();
        if(i!==-1)location.hash=titleLink(m);
      };
      results.append(button);
    }
  }
  get('.vs-modes').onclick=e=>{
    if(!e.target.dataset.mode)return;
    mode=e.target.dataset.mode;
    for(const b of get('.vs-modes').children)b.setAttribute('aria-pressed',b===e.target);
    paint();
  };
  paint();
  try{
    if(window.OffscreenCanvas&&window.createImageBitmap)
      worker=new Worker(new URL('./visual-worker.js?v=151',import.meta.url),{type:'module'});
  }catch{}
  async function read(m){
    const art=artOf(m.cover),hit=cache.get(m);
    if(hit?.art===art)return hit.data;
    let data;
    if(worker){
      const picture=await loadCover(source(m));
      if(worker)data=await new Promise(resolve=>{
        const timer=setTimeout(stop,12000);
        pending=value=>{clearTimeout(timer);pending=null;resolve(value)};
        worker.onmessage=e=>pending(e.data);
        worker.onerror=stop;
        worker.postMessage(picture);
      });
    }
    if(!data&&dialog.open){
      const img=await decodeCover(await loadCover(m.cover));
      if(!dialog.open)return;
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(img,0,0,width,height);
      data=fingerprint(ctx.getImageData(0,0,width,height).data);
    }
    if(data&&art===artOf(m.cover))cache.set(m,{art,data});
    return data;
  }
  try{
    const seed=await read(reference);
    if(!dialog.open)return;
    for(const colour of seed.colours){
      const swatch=document.createElement('i');
      swatch.style.background=colour;
      get('.vs-strip').append(swatch);
    }
    if(!others.length){
      progress.textContent='Add another title with a cover to this shelf to compare artwork.';
      return;
    }
    for(const m of others){
      if(!dialog.open)return;
      const index=rows.length+skipped;
      if(index%10===0)progress.textContent='Comparing '+(index+1)+' of '+others.length+' covers…';
      try{
        const data=await read(m);
        if(!dialog.open)return;
        rows.push({m,scores:compare(seed,data)});
      }catch{skipped++}
    }
    paint();
    progress.textContent=rows.length?'Closest matches · '+rows.length+' compared'+(skipped?' · '+skipped+' unreadable':''):'No other covers could be read.';
  }catch{progress.textContent='Could not read this cover. Try another image.'}
  finally{stop()}
}
