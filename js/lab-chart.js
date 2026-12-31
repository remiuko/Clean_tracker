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

export function prepareChart(layer,frame){
  const root=layer.attachShadow({mode:'open'})
  root.innerHTML=`
    <style>
      :host{display:block;min-width:0;margin-bottom:16px}
      :host([hidden]),[hidden]{display:none!important}
      header,nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:9px}
      strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:65px}
      select,button{min-width:0;max-width:100%;cursor:pointer;background:var(--surf);color:inherit;font:13px system-ui;padding:8px;border:1px solid var(--line);border-radius:8px}
      select{flex:2;min-width:110px}
      button[aria-pressed=true]{color:var(--acc);border-color:var(--acc)}
      .plot{height:clamp(270px,37vh,380px);border-radius:12px;overflow:hidden;background:#101221}
      iframe{display:block}
      p{color:var(--t2);font:13px/1.5 system-ui;margin:8px 0;overflow-wrap:anywhere}
    </style>
    <header><strong></strong><select aria-label="Chart title"></select><button>Remove chart</button></header>
    <nav aria-label="Chart view"><button data-view="ratings">Ratings</button><button data-view="rank">Clash rank</button><button data-view="reading">Reading</button></nav>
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
  let selected,items=[],metric='ratings',previous
  function send(){
    modes.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===metric)))
    if(!selected)return
    const point=chartPoint(selected,metric,window.ARENA?.chartRanks(items),avg(selected))
    const key=JSON.stringify(point)
    if(key===previous)return
    previous=key
    const labels=['Story','Art','World','Cast']
    const line={
      ratings:point.scores.map((n,i)=>labels[i]+' '+(n??'—')).join('  ·  '),
      rank:point.rankedCount===null?'Clash rankings locked':point.rank===null?'No Clash rank':'#'+point.rank+' of '+point.rankedCount+'  ·  '+Math.round(point.elo)+' Elo',
      reading:point.status+'  ·  Chapter '+(point.read??'—')+'  ·  Latest '+(point.latest??'—')+'  ·  Total '+(point.total??'—')
    }
    note.textContent=line[metric]
    port.postMessage({books:[point]})
  }
  function refresh(){
    layer.hidden=location.hash!=='#data/dashboard'||dashboard.hidden||window.CleanTrackerPlugins?.isEnabled('dashboard')===false
    if(layer.hidden)return
    items=scopedList().filter(m=>m.title).sort((a,b)=>a.title.localeCompare(b.title))
    if(!items.includes(selected))selected=items.find(m=>avg(m)!==null)||items[0]
    if(select.length!==items.length||items.some((m,i)=>select.options[i].textContent!==m.title))
      select.replaceChildren(...items.map((m,i)=>new Option(m.title,String(i))))
    select.selectedIndex=items.indexOf(selected)
    select.disabled=!selected
    root.querySelector('.plot').hidden=root.querySelector('nav').hidden=!selected
    if(!selected){previous=null;note.textContent='Add a title to this tracker to see your chart.';return}
    send()
  }
  select.onchange=()=>{selected=items[select.selectedIndex];send()}
  modes.forEach(button=>button.onclick=()=>{metric=button.dataset.view;send()})
  const events=new AbortController()
  const visibility=new MutationObserver(refresh)
  visibility.observe(dashboard,{attributes:true,attributeFilter:["hidden"]})
  for(const event of ['hashchange','tracker-chart-update'])window.addEventListener(event,refresh,{signal:events.signal})
  refresh()
  return ()=>{events.abort();visibility.disconnect()}
}
