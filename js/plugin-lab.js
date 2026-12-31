import {examples} from './lab-examples.js?v=196'

// This code runs inside the opaque-origin frame. Only the worker runs draft code.
function preview(){
  "use strict"
  const canvas=document.querySelector('canvas')
  const pointer={x:.5,y:.5}
  const titles=[
    {title:'Quiet Orbit',read:84,scores:[9,7,8,6]},
    {title:'Ember Road',read:12,scores:[6,8,7,9]},
    {title:'Tide Atlas',read:55,scores:[8,6,9,8]},
    {title:'Ink Season',read:104,scores:[7,9,6,8]}
  ]
  addEventListener('message',event=>{
    if(event.source!==parent || !event.ports[0])return
    const port=event.ports[0]
    let {source,playing,accent,speed}=event.data
    let worker, timeout, pending=false, stopped=false, dirty=true, t=0, last=0
    function fail(reason){
      stopped=true
      clearTimeout(timeout)
      worker?.terminate()
      port.postMessage(String(reason).slice(0,240))
    }
    try {
      if(!canvas.transferControlToOffscreen)throw Error('Live drawing needs a browser with OffscreenCanvas support.')
      const script=source+'\n'+`
        let canvas,ctx
        self.onmessage=({data})=>{
          if(data.canvas){
            canvas=data.canvas
            ctx=canvas.getContext('2d')
          }
          const {w,h,scale}=data
          if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
            canvas.width=Math.round(w*scale)
            canvas.height=Math.round(h*scale)
          }
          ctx.reset()
          ctx.scale(scale,scale)
          draw({...data,ctx})
          self.postMessage('drawn')
        }`
      const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
      worker=new Worker(url)
      URL.revokeObjectURL(url)
      const offscreen=canvas.transferControlToOffscreen()
      let first=true
      worker.onerror=e=>{e.preventDefault();fail(e.message||'Drawing failed')}
      worker.onmessage=({data})=>{
        if(data!=='drawn'||!pending)return
        clearTimeout(timeout)
        pending=false
        if(first){port.postMessage(null);first=false}
        if(dirty||playing)requestAnimationFrame(paint)
      }
      function paint(now){
        if(stopped||pending||(!dirty&&!playing))return
        if(playing&&last)t+=Math.min(now-last,100)*speed/1000
        last=now
        dirty=false
        pending=true
        const message={w:innerWidth,h:innerHeight,t,pointer,accent,titles,scale:Math.min(2,devicePixelRatio)}
        if(first)message.canvas=offscreen
        timeout=setTimeout(()=>fail('Drawing timed out. Edit the code and run again.'),3000)
        worker.postMessage(message,first?[offscreen]:[])
      }
      function invalidate(){
        if(dirty)return
        dirty=true
        if(!pending)requestAnimationFrame(paint)
      }
      window.onresize=invalidate
      window.onpointerdown=window.onpointermove=e=>{
        pointer.x=e.clientX/innerWidth
        pointer.y=e.clientY/innerHeight
        invalidate()
      }
      port.onmessage=({data})=>{
        ;({playing,accent,speed}=data)
        invalidate()
      }
      requestAnimationFrame(paint)
    }catch(e){fail(e.message)}
  },{once:true})
}

const documentSource=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'">
<style>body{margin:0;overflow:hidden}canvas{width:100vw;height:100vh;display:block;touch-action:pan-y}</style>
<canvas></canvas><script>(${preview.toString()})()</script>`

// Keep executable drafts outside tracker backups and library transactions.
function experiments(change){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('clean-tracker-lab',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('experiments',{keyPath:'id'})
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result
      try{
        const tx=db.transaction('experiments',change?'readwrite':'readonly')
        const store=tx.objectStore('experiments')
        let rows, conflict=false
        tx.oncomplete=()=>resolve(rows.result)
        tx.onabort=()=>reject(conflict?Error('Conflict'):tx.error)
        if(!change)rows=store.getAll()
        else{
          const {previous,next}=change
          const write=()=>{
            if(next)store.put(next)
            else store.delete(previous.id)
            rows=store.getAll()
          }
          if(previous){
            const current=store.get(previous.id)
            current.onsuccess=()=>{
              if(current.result?.revision===previous.revision)write()
              else{conflict=true;tx.abort()}
            }
          }else write()
        }
      }catch(error){reject(error)}
      finally{db.close()}
    }
  })
}

const layout=`
<style>
:host{display:block;min-width:0;color:var(--t1);font:14px system-ui}
*{box-sizing:border-box}
[hidden]{display:none!important}
header,nav,.tools,.actions,label{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header,.tools{justify-content:space-between}
h2{font-size:22px;letter-spacing:-.6px;margin:0}
small,p,label{color:var(--t2);font-size:12px}
p{line-height:1.5;margin:10px 0}
button,select,textarea,#name{font:inherit;color:inherit;background:var(--surf);border:1px solid var(--line);border-radius:8px;padding:8px 12px}
button,select,input{cursor:pointer}
button:hover,button[aria-pressed=true]{border-color:var(--acc);color:var(--acc)}
nav{margin:14px 0;gap:6px}
nav button{flex:1;text-align:left;min-width:95px}
nav small{display:block;font-size:10px;letter-spacing:1px;text-transform:uppercase;margin-bottom:4px}
.stage{position:relative;overflow:hidden;border-radius:13px;background:#090e1b;height:clamp(280px,48vh,540px)}
iframe{display:block;width:100%;height:100%;border:0}
output{position:absolute;top:14px;left:14px;background:#101424cc;color:white;font:12px system-ui;padding:6px 10px;border-radius:8px;max-width:90%;overflow-wrap:anywhere;pointer-events:none}
output.error{color:#ffb7ae}
.tools{margin:12px 0}
input[type=color]{width:32px;height:30px;background:none;border:none;padding:0}
textarea{font:13px/1.55 monospace;display:block;resize:vertical;tab-size:2;width:100%;min-height:260px;cursor:text;white-space:pre}
.actions{margin-top:10px}
#name,#saved{flex:1;min-width:120px;max-width:100%}
#notice{overflow-wrap:anywhere}
#editor{padding-bottom:54px}
#run{background:var(--acc);color:var(--bg);font-weight:650}
@media(max-width:540px){.stage{height:clamp(235px,37svh,350px)}.tools{padding-bottom:48px}nav button{font-size:12px;padding:8px 6px;min-width:0}.tools{gap:8px}button,select{font-size:13px;padding:8px}}
</style>
<header><h2>Plugin Lab</h2><small>Sample titles only</small></header>
<nav aria-label="Starter experiments"></nav>
<div class="stage"><output role="status"></output></div>
<div class="tools">
<div class="actions" style="margin:0">
<button id="motion"></button>
<label>Speed <select><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>
<label>Ink <input type="color" value="#9893ff"></label>
</div>
<button id="edit" aria-expanded="false" aria-controls="editor">Edit code</button>
</div>
<section id="editor" hidden>
<div class="actions"><select id="saved" aria-label="Saved experiments"></select><button id="open">Open</button></div>
<div class="actions"><input id="name" type="text" aria-label="Experiment name" placeholder="Experiment name" maxlength="60">
<button id="store">Save</button><button id="copy">Save a copy</button><button id="remove">Delete</button></div>
<p id="notice" role="status"></p>
<p>Use draw() to paint the canvas. Move or touch the preview to change pointer.x and pointer.y. Run only code you trust.</p>
<textarea aria-label="Drawing function" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>
<div class="actions"><button id="run">Run</button><button id="reset">Reset code</button><button id="save">Download JS</button></div>
<p>Saves stay in this browser, outside tracker backups. Download JS for a portable copy of the code.</p>
</section>`

export function renderLab(host,signal){
  if(host.querySelector('.lab-root'))return
  const root=document.createElement('div')
  root.className='lab-root'
  const ui=root.attachShadow({mode:'open'})
  ui.innerHTML=layout
  host.replaceChildren(root)
  const get=s=>ui.querySelector(s)
  const source=get('textarea'), status=get('output'), motion=get('#motion')
  const drafts=examples.map(e=>e.draw.toString())
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let id=0, frame, port, visible=true
  function settings(){
    return {playing:playing&&visible,accent:get('input[type=color]').value,speed:Number(get('.tools select').value)}
  }
  function update(){
    motion.textContent=playing?'Pause':'Play'
    port?.postMessage(settings())
  }
  function stop(){
    port?.close()
    frame?.remove()
    frame=port=null
  }
  function run(){
    stop()
    status.className=''
    status.textContent='Starting…'
    const next=document.createElement('iframe')
    frame=next
    next.title=examples[id].name+' preview'
    next.setAttribute('sandbox','allow-scripts')
    next.referrerPolicy='no-referrer'
    const channel=new MessageChannel()
    port=channel.port1
    port.onmessage=({data})=>{
      if(next!==frame)return
      status.className=data?'error':''
      status.textContent=data||'Sample · '+examples[id].type
      if(data)stop()
    }
    const code=source.value
    next.onload=()=>{
      if(next.isConnected)next.contentWindow.postMessage({...settings(),source:code},'*',[channel.port2])
    }
    next.srcdoc=documentSource
    get('.stage').prepend(next)
  }
  const name=get('#name'), picker=get('#saved'), notice=get('#notice')
  let active=null, records=[], busy=false
  function current(){
    return {name:name.value.trim(),index:id,code:source.value,ink:get('input[type=color]').value,speed:get('.tools select').value}
  }
  function modified(){
    const values=current()
    return active&&Object.keys(values).some(key=>values[key]!==active[key])
  }
  function controls(){
    get('#store').textContent=active?'Update':'Save'
    get('#copy').hidden=get('#remove').hidden=!active
    get('#open').disabled=busy||!picker.value
    for(const selector of ['#store','#copy','#remove'])get(selector).disabled=busy
  }
  function changed(){
    notice.textContent=modified()||!active?'Unsaved changes':'Saved locally'
  }
  async function refresh(change){
    if(busy)return
    busy=true
    controls()
    try{
      records=await experiments(change)
      records.sort((a,b)=>b.updated-a.updated)
      picker.replaceChildren(new Option(records.length?'Choose a save':'No saves yet',''))
      for(const row of records)picker.add(new Option(row.name+' · '+examples[row.index].type,row.id))
      if(change){
        active=change.next
        if(active){
          if(!change.previous&&drafts[id]===active.code)drafts[id]=examples[id].draw.toString()
          picker.value=active.id
          changed()
        }else{
          drafts[id]=source.value
          notice.textContent='Save deleted. Code remains in the editor.'
        }
        highlight()
      }
    }catch(error){
      notice.textContent=error?.message==='Conflict'
        ?'This save changed in another tab. Save a copy or reload.'
        :'Local storage unavailable. Download JS to keep your code.'
    }finally{busy=false;controls()}
  }
  function save(copy){
    const values=current()
    if(!values.name){notice.textContent='Enter a name first.';name.focus();return}
    const previous=copy?null:active
    if(copy&&values.name===active.name){
      values.name=values.name.slice(0,53)+' (copy)'
      name.value=values.name
    }
    const next={...values,id:previous?.id||crypto.randomUUID(),updated:Date.now(),revision:(previous?.revision||0)+1}
    refresh({previous,next})
  }
  get('#store').onclick=()=>save(false)
  get('#copy').onclick=()=>save(true)
  get('#remove').onclick=()=>{
    if(active&&confirm('Delete “'+active.name+'” from this browser?'))refresh({previous:active,next:null})
  }
  name.onkeydown=e=>e.stopPropagation()
  name.oninput=changed
  picker.onchange=controls
  get('#open').onclick=()=>{
    const row=records.find(item=>item.id===picker.value)
    if(!row||busy||(modified()&&!confirm('Discard unsaved changes to this experiment?')))return
    stop()
    active=row
    id=row.index
    source.value=row.code
    name.value=row.name
    get('input[type=color]').value=row.ink
    get('.tools select').value=row.speed
    status.className=''
    status.textContent='Press Run to preview this save.'
    notice.textContent='Saved locally'
    highlight()
    controls()
  }
  function highlight(){
    get('nav').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===id&&!active)))
  }
  function choose(index){
    if(busy||(modified()&&!confirm('Discard unsaved changes to this experiment?')))return
    active=null
    name.value=''
    notice.textContent=''
    controls()
    id=index
    source.value=drafts[id]
    highlight()
    run()
  }
  examples.forEach((example,index)=>{
    const b=document.createElement('button')
    b.innerHTML='<small>'+example.type+'</small>'+example.name
    b.onclick=()=>choose(index)
    get('nav').append(b)
  })
  source.onkeydown=e=>{
    e.stopPropagation()
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}
  }
  source.oninput=()=>{if(!active)drafts[id]=source.value;changed()}
  get('#run').onclick=run
  get('#reset').onclick=()=>{
    if(source.value!==examples[id].draw.toString()&&!confirm('Discard edits to this drawing?'))return
    source.value=examples[id].draw.toString()
    source.oninput()
    run()
  }
  get('#save').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([source.value],{type:'text/javascript'}))
    link.download=examples[id].name.toLowerCase().replaceAll(' ','-')+'.js'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  get('#edit').onclick=()=>{
    const editor=get('#editor')
    editor.hidden=!editor.hidden
    get('#edit').setAttribute('aria-expanded',String(!editor.hidden))
    if(!editor.hidden)source.focus()
  }
  motion.onclick=()=>{playing=!playing;update()}
  get('.tools select').onchange=get('input[type=color]').oninput=()=>{update();changed()}
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    update()
  })
  observer.observe(get('.stage'))
  function dispose(){observer.disconnect();stop();root.remove()}
  if(signal)signal.addEventListener('abort',dispose,{once:true})
  else window.addEventListener('hashchange',dispose,{once:true})
  update()
  choose(0)
  refresh()
}
