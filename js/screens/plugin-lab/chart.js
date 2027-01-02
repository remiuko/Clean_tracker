// Only the chosen title's display fields cross the sandbox boundary.
function number(value){
  return value==null||value===''||!Number.isFinite(+value)?null:+value
}

export function chartPoint(title,metric,ranking,average){
  const entry=ranking?.get(title)
  return {
    title:String(title.title),metric,
    scores:['story','art','world','characters'].map(key=>number(title[key])),
    average,rank:entry?.rank??null,elo:entry?.elo??null,
    rankedCount:ranking?.size??null,
    read:number(title.read),total:number(title.total),latest:number(title.latest),
    status:String(title.status)
  }
}

// Project a fresh copy. Fields outside the chosen view never reach the worker.
export function livePoint(item,metric,ranking,average,label){
  const point=chartPoint(item,metric,ranking,average)
  const fields={
    ratings:['scores','average'],
    rank:['rank','elo','rankedCount'],
    reading:['status','read','total','latest']
  }[metric]
  return {title:label,metric,...Object.fromEntries(fields.map(key=>[key,point[key]]))}
}

export function prepareChart(layer,frame){
  const root=layer.attachShadow({mode:'open'})
  root.innerHTML=`
    <style>
      :host{display:block;min-width:0;margin-bottom:16px}
      :host([hidden]),[hidden]{display:none!important}
      header,nav,.choices,#picked{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:9px}
      strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:65px}
      select,button{min-width:0;max-width:100%;cursor:pointer;background:var(--surf);color:inherit;font:13px system-ui;padding:8px;border:1px solid var(--line);border-radius:8px}
      select{flex:2;min-width:110px}
      button[aria-pressed=true]{color:var(--acc);border-color:var(--acc)}
      .choices{color:var(--t2);font:12px system-ui}
      .choices label{display:flex;align-items:center;gap:4px}
      #picked button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:5px 9px}
      .plot{height:clamp(270px,37vh,380px);border-radius:12px;overflow:hidden;background:#101221}
      iframe{display:block}
      p{color:var(--t2);font:13px/1.5 system-ui;margin:8px 0;overflow-wrap:anywhere}
    </style>
    <header><strong></strong><select aria-label="Chart title"></select><button>Remove chart</button></header>
    <nav aria-label="Chart view"><button data-view="ratings">Ratings</button><button data-view="rank">Clash rank</button><button data-view="reading">Reading</button></nav>
    <div class="choices">
      <select aria-label="Compare with" disabled></select>
      <label><input type="checkbox">Share names</label>
      <span>Live · selected view only · until reload</span>
    </div>
    <div id="picked"></div>
    <div class="plot"></div><p role="status"></p>`
  root.querySelector('.plot').append(frame)
  document.getElementById('dashboard').before(layer)
}

export function mountChart(layer,port,name,restore){
  const root=layer.shadowRoot, select=root.querySelector('select')
  const modes=root.querySelectorAll('[data-view]')
  const dashboard=document.getElementById('dashboard')
  const note=root.querySelector('p')
  root.querySelector('strong').textContent=name
  root.querySelector('header button').onclick=restore
  const compare=root.querySelector('.choices select'), names=root.querySelector('input')
  const picked=root.querySelector('#picked')
  let selected=[],items=[],metric='ratings',previous
  const labels=['Story','Art','World','Cast']
  function describe(point){
    if(metric==='ratings')return point.scores.map((n,i)=>labels[i]+' '+(n??'—')).join('  ·  ')
    if(metric==='rank')return point.rankedCount===null?'Clash rankings locked':point.rank===null?'No Clash rank':'#'+point.rank+' of '+point.rankedCount+'  ·  '+Math.round(point.elo)+' Elo'
    return point.status+'  ·  Chapter '+(point.read??'—')+'  ·  Latest '+(point.latest??'—')+'  ·  Total '+(point.total??'—')
  }
  function send(){
    modes.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===metric)))
    root.querySelector('.plot').hidden=!selected.length
    if(!selected.length){
      if(previous)port.postMessage({books:null,resetData:true})
      previous=null
      names.checked=false
      note.textContent=items.length?'Choose a title to share live data for this view.':'Add a title to this tracker to see your chart.'
      return
    }
    const ranking=metric==='rank'?window.ARENA?.chartRanks(items):null
    const books=selected.map((item,i)=>livePoint(item,metric,ranking,metric==='ratings'?avg(item):null,
      names.checked?String(item.title):'Title '+(i+1)))
    const key=JSON.stringify(books)
    if(key===previous)return
    previous=key
    note.textContent=books.length===1?describe(books[0]):books.map(point=>point.title+' · '+describe(point)).join('  /  ')
    port.postMessage({books})
  }
  function controls(){
    select.replaceChildren(new Option('Choose title',''),...items.map((item,i)=>new Option(item.title,i)))
    select.value=selected.length?String(items.indexOf(selected[0])):''
    select.disabled=!items.length
    compare.replaceChildren(new Option(selected.length===4?'4 titles selected':'Compare with…',''))
    for(const [i,item] of items.entries())if(!selected.includes(item))compare.add(new Option(item.title,i))
    compare.disabled=!selected.length||selected.length===4||compare.length===1
    picked.replaceChildren(...selected.map((item,i)=>{
      const button=document.createElement('button')
      button.textContent=(i+1)+' · '+item.title+' ×'
      button.setAttribute('aria-label','Stop sharing '+item.title)
      button.onclick=()=>{selected=selected.filter(m=>m!==item);controls()}
      return button
    }))
    send()
  }
  function refresh(){
    layer.hidden=location.hash!=='#data/dashboard'||dashboard.hidden||window.CleanTrackerPlugins?.isEnabled('dashboard')===false
    if(layer.hidden)return
    const next=scopedList().filter(m=>m.title).sort((a,b)=>a.title.localeCompare(b.title))
    const changed=items.length!==next.length||next.some((m,i)=>items[i]!==m||select.options[i+1]?.textContent!==m.title)
    items=next
    if(changed||!select.length){
      selected=selected.filter(m=>items.includes(m))
      controls()
    }else send()
  }
  select.onchange=()=>{
    const item=items[select.selectedIndex-1]
    selected=item?[item,...selected.slice(1).filter(m=>m!==item)]:[]
    controls()
  }
  compare.onchange=()=>{
    if(compare.value&&selected.length<4)selected.push(items[Number(compare.value)])
    controls()
  }
  names.onchange=send
  modes.forEach(button=>button.onclick=()=>{metric=button.dataset.view;send()})
  const events=new AbortController()
  const visibility=new MutationObserver(refresh)
  visibility.observe(dashboard,{attributes:true,attributeFilter:["hidden"]})
  for(const event of ['hashchange','tracker-chart-update'])window.addEventListener(event,refresh,{signal:events.signal})
  refresh()
  return ()=>{events.abort();visibility.disconnect()}
}
