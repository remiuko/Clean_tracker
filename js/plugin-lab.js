import {archive,readHistory,historyDialog,limit} from './lab-history.js?v=205'
import {mountCovers} from './lab-covers.js?v=204'
import {encodePlugin,readPlugin,uniqueName} from './lab-package.js?v=203'
import {prepareChart,mountChart} from './lab-chart.js?v=206'
import {prepareRail,mountRail} from './lab-library.js?v=219'
import {examples} from './lab-examples.js?v=206'
import {mountVisualCheck} from './screens/plugin-lab/visual-check.js?v=228'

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
    let {source,playing,accent,speed,high}=event.data
    // Backgrounds cover the page, so they follow the quality setting and ease off when drawing is slow.
    let detail=1, cost=0, sent=0
    const density=()=>!event.data.background?Math.min(2,devicePixelRatio):
      Math.min(high?2:1,devicePixelRatio,Math.sqrt(4e6/Math.max(1,innerWidth*innerHeight)))*detail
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
        let canvas,ctx,books
        self.onmessage=({data})=>{
          if(data.books||data.resetData){
            books?.forEach(book=>book.cover?.close())
            books=data.books
            return
          }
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
          draw({...data,ctx,titles:books||data.titles})
          if(data.covers){
            const bitmap=canvas.transferToImageBitmap()
            self.postMessage(bitmap,[bitmap])
          }else self.postMessage('drawn')
        }`
      const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
      worker=new Worker(url)
      URL.revokeObjectURL(url)
      const offscreen=event.data.covers?new OffscreenCanvas(192,288):canvas.transferControlToOffscreen()
      let first=true
      worker.onerror=e=>{e.preventDefault();fail(e.message||'Drawing failed')}
      worker.onmessage=({data})=>{
        if(!pending)return
        if(event.data.covers){
          if(!(data instanceof ImageBitmap)||data.width!==192||data.height!==288)return fail('Invalid cover frame')
          port.postMessage(data,[data])
          first=false
        }else if(data!=='drawn')return
        clearTimeout(timeout)
        pending=false
        if(first){port.postMessage(null);first=false}
        if(event.data.background&&playing&&!event.data.covers){
          const spent=performance.now()-sent
          cost=cost?cost*.9+spent*.1:spent
          if(cost>40&&detail>.5){detail=detail>.8?.75:.5;cost=0}
        }
        if(dirty||playing){
          if(event.data.background&&playing)setTimeout(()=>requestAnimationFrame(paint),high?0:24)
          else requestAnimationFrame(paint)
        }
      }
      function paint(now){
        if(stopped||pending||(!dirty&&!playing))return
        if(playing&&last)t+=Math.min(now-last,100)*speed/1000
        last=now
        dirty=false
        pending=true
        const message={covers:event.data.covers,w:event.data.covers?192:innerWidth||640,h:event.data.covers?288:innerHeight||280,t,pointer,accent,titles,scale:density()}
        if(first)message.canvas=offscreen
        timeout=setTimeout(()=>fail('Drawing timed out. Edit the code and run again.'),3000)
        sent=performance.now()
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
        if(data.books||data.resetData){
          worker.postMessage(data,(data.books||[]).map(book=>book.cover).filter(Boolean))
          if(!data.keepFocus)pointer.x=.5
          invalidate()
          return
        }
        if(data.focus!==undefined){pointer.x=data.focus;invalidate();return}
        if(data.snapshot){
          // Read only the displayed drawing. Never run a draft to make a thumbnail.
          let thumbnail=null
          try{
            const tile=document.createElement('canvas')
            tile.width=320
            tile.height=Math.min(280,Math.max(1,Math.round(320*canvas.height/canvas.width)))
            tile.getContext('2d').drawImage(canvas,0,0,tile.width,tile.height)
            thumbnail=tile.toDataURL('image/webp',.8)
          }catch{}
          port.postMessage({thumbnail})
          return
        }
        ;({playing,accent,speed,high}=data)
        detail=1
        cost=0
        invalidate()
      }
      if(event.data.background)paint(performance.now())
      else requestAnimationFrame(paint)
    }catch(e){fail(e.message)}
  },{once:true})
}

const documentSource=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; style-src 'unsafe-inline'; connect-src 'none'; base-uri 'none'">
<style>body{margin:0;overflow:hidden}canvas{width:100vw;height:100vh;display:block;touch-action:pan-y}</style>
<canvas></canvas><script>(${preview.toString()})()</script>`

// Keep executable drafts outside tracker backups and library transactions.
function experiments(change,historyId){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('clean-tracker-lab',2)
    request.onupgradeneeded=({oldVersion})=>{
      if(!oldVersion)request.result.createObjectStore('experiments',{keyPath:'id'})
      request.result.createObjectStore('history',{keyPath:['id','revision']})
    }
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{
      const db=request.result
      try{
        const tx=db.transaction(['experiments','history'],change?'readwrite':'readonly')
        const store=tx.objectStore('experiments')
        let rows, conflict=false
        tx.oncomplete=()=>resolve(rows.result)
        tx.onabort=()=>reject(conflict?Error('Conflict'):tx.error)
        if(historyId)rows=readHistory(tx.objectStore('history'),historyId)
        else if(!change)rows=store.getAll()
        else{
          const {previous,next}=change
          const write=()=>{
            if(change.imported)store.add(next)
            else if(next)store.put(next)
            else store.delete(previous.id)
            rows=store.getAll()
          }
          if(previous){
            const current=store.get(previous.id)
            current.onsuccess=()=>{
              if(current.result?.revision===previous.revision){
                archive(tx.objectStore('history'),current.result,next)
                write()
              }
              else{conflict=true;tx.abort()}
            }
          }else write()
        }
      }catch(error){reject(error)}
      finally{db.close()}
    }
  })
}

// This layer belongs to the tracker session, independent of the editor route.
async function fingerprint(row){
  const bytes=new TextEncoder().encode(JSON.stringify([row.id,row.code,row.ink,row.speed]))
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.')
}
function effectTarget(target,label){
  const covers=target==='covers',showcase=target==='showcase',library=target==='library',chart=target==='chart'
  const backgroundKey='ct.lab.'+target
  let applied, pending, generation=0
  const announce=message=>window.dispatchEvent(new CustomEvent('lab-'+target+'-state',{detail:message}))
  function stopTarget(message=''){
    generation++
    pending?.dispose()
    applied?.dispose()
    pending=applied=null
    announce(message)
  }
  function clearBackground(message=''){
    try{localStorage.removeItem(backgroundKey)}catch{}
    stopTarget(message)
  }
  window.addEventListener('lab-'+target+'-clear',()=>clearBackground())

  // A revocation in another tab must stop this worker without clearing
  // a replacement approved there or executing the replacement here.
  window.addEventListener('storage',event=>{
    if(event.storageArea!==localStorage||(event.key!==null&&event.key!==backgroundKey))return
    const current=localStorage.getItem(backgroundKey)
    if(current&&current===(pending||applied)?.selection)return
    stopTarget(applied||pending?'Selection changed in another tab.':'')
  })

  async function restoreBackground(){
    const ticket=generation
    try{
      const selection=localStorage.getItem(backgroundKey)
      if(!selection)return
      const row=(await experiments()).find(item=>selection.startsWith(item.id+':'))
      if(ticket!==generation||localStorage.getItem(backgroundKey)!==selection)return
      if(!row||row.index!==(chart?1:library?2:0))return clearBackground()
      await applyBackground(row,selection)
    }catch{if(ticket===generation)clearBackground()}
  }

  async function applyBackground(row,expected){
    const ticket=++generation
    pending?.dispose()
    pending=null
    announce('Starting '+label+'…')
    let selection
    try{selection=row.id+':'+await fingerprint(row)}
    catch{if(ticket===generation)announce('Unable to verify this save.');return}
    if(ticket!==generation)return
    if(expected&&localStorage.getItem(backgroundKey)!==expected)return stopTarget()
    if(expected&&expected!==selection)return clearBackground()
    const frame=document.createElement('iframe')
    const style=document.createElement('style')
    style.textContent=(covers||chart||library)?'':showcase?`
      #sc_stage #sc_bg{visibility:hidden!important}
      #lab-showcase{position:absolute;inset:0;pointer-events:none;background:var(--well);overflow:hidden}
      #lab-showcase iframe{display:block;opacity:.9}
    `:`
      html:root body,html:root body .main{background:transparent!important}
      html:root #pgbg{display:none!important}
      #lab-background{position:fixed;inset:0;width:100%;height:100%;border:0;z-index:-1;pointer-events:none;background:var(--bg)}
      #lab-background iframe{width:100%;height:100%;border:0;opacity:.52;display:block}
    `
    const layer=document.createElement('div')
    layer.inert=true
    layer.setAttribute('aria-hidden','true')
    layer.style.cssText='position:fixed;inset:0;opacity:0;pointer-events:none;z-index:-1'
    frame.style.cssText='width:100%;height:100%;border:0'
    frame.setAttribute('sandbox','allow-scripts')
    frame.referrerPolicy='no-referrer'
    frame.title='Plugin Lab '+target
    const {port1:port,port2}=new MessageChannel()
    const root=document.documentElement
    let visible=target==='background',unmount,overlay
    const options=()=>({playing:visible&&!document.hidden&&root.classList.contains('fx-anim'),high:root.classList.contains('high-quality'),accent:row.ink,speed:Number(row.speed)})
    let motion,quality
    function sync(){
      const settings=options()
      if(settings.playing===motion&&settings.high===quality)return
      motion=settings.playing
      quality=settings.high
      port.postMessage(settings)
    }
    const observer=new MutationObserver(sync)
    const viewport=!covers&&target!=='background'?new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting
      sync()
    }):null
    const timer=setTimeout(()=>fail(),7000)
    const instance={row,selection,dispose(){
      clearTimeout(timer)
      observer.disconnect()
      viewport?.disconnect()
      unmount?.()
      document.removeEventListener('visibilitychange',sync)
      port.close()
      layer.remove()
      style.remove()
    }}
    pending=instance
    function fail(){
      if(applied===instance){
        applied=null
      }else if(pending===instance){
        pending=null
      }else return
      if(applied?.selection!==selection){
        try{if(localStorage.getItem(backgroundKey)===selection)localStorage.removeItem(backgroundKey)}catch{}
      }
      instance.dispose()
      announce(label+' failed. Check the drawing in the editor.')
    }
    port.onmessage=({data})=>{
      if(covers&&data instanceof ImageBitmap){
        if(applied===instance)return overlay.update(data)
        if(pending!==instance){data.close();return}
      }else if(data||covers)return fail()
      if(pending!==instance)return
      clearTimeout(timer)
      try{
        if(expected){
          if(localStorage.getItem(backgroundKey)!==expected)return stopTarget()
        }else localStorage.setItem(backgroundKey,selection)
      }catch{fail();return}
      applied?.dispose()
      applied=instance
      pending=null
      layer.id='lab-'+target
      if(covers){
        overlay=mountCovers(value=>{visible=value;sync()})
        unmount=overlay.dispose
        overlay.update(data)
      }else layer.removeAttribute('style')
      if(library||chart){
        layer.inert=false
        layer.removeAttribute('aria-hidden')
        unmount=(chart?mountChart:mountRail)(layer,port,row.name,()=>clearBackground())
      }
      viewport?.observe(layer)
      document.head.append(style)
      observer.observe(root,{attributes:true,attributeFilter:['class']})
      document.addEventListener('visibilitychange',sync)
      sync()
      announce('')
    }
    frame.onload=()=>{
      if(pending===instance)frame.contentWindow.postMessage({...options(),background:true,covers,source:row.code},'*',[port2])
    }
    frame.srcdoc=documentSource
    if(chart)return prepareChart(layer,frame)
    if(library)return prepareRail(layer,frame)
    if(covers)layer.style.cssText='position:fixed;top:0;left:0;width:192px;height:288px;opacity:0;pointer-events:none;z-index:-1'
    layer.append(frame)
    if(showcase){
      layer.style.position='absolute'
      document.getElementById('sc_bg').after(layer)
    }else document.body.append(layer)
  }

  return {target,label,apply:applyBackground,clear:clearBackground,restore:restoreBackground,
    get active(){return applied?.row},
    get starting(){return !!pending},
    uses:id=>[pending,applied].some(item=>item?.row.id===id)}
}
const targets=[effectTarget('background','Background'),effectTarget('showcase','Showcase'),effectTarget('covers','Covers'),effectTarget('library','Library'),effectTarget('chart','Chart')]
export function restoreBackground(){return Promise.all(targets.map(t=>t.restore()))}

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
.stage{position:relative;overflow:hidden;border-radius:13px;background:#090e1b;height:clamp(280px,48vh,540px)}
iframe{display:block;width:100%;height:100%;border:0}
output,#previewStatus{position:absolute;top:14px;left:14px;background:#101424cc;color:white;font:12px system-ui;padding:6px 10px;border-radius:8px;max-width:90%;overflow-wrap:anywhere;pointer-events:none}
output.error{color:#ffb7ae}
.tools{margin:12px 0}
input[type=color]{width:32px;height:30px;background:none;border:none;padding:0}
textarea{font:13px/1.55 monospace;display:block;resize:vertical;tab-size:2;width:100%;min-height:260px;cursor:text;white-space:pre}
.actions{margin-top:10px}
#name,#saved{flex:1;min-width:120px;max-width:100%}
#notice{overflow-wrap:anywhere}
#run{background:var(--acc);color:var(--bg);font-weight:650}
@media(max-width:540px){.stage{height:clamp(235px,37svh,350px)}}
#grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(145px,100%),1fr));gap:10px;max-height:45vh;overflow:auto;margin-top:10px}
#grid:empty{display:none}
article{background:var(--surf);border:1px solid var(--line);border-radius:10px;overflow:hidden;min-width:0}
article button{border:none;padding:6px 10px;background:transparent}
article div{display:flex;justify-content:space-between;align-items:center}
.preview{width:100%;padding:0;text-align:left}
.preview span{display:grid;place-items:center;background:#090e1b;color:#bcc3de;aspect-ratio:1.9;font-size:11px}
.preview img{width:100%;height:100%;object-fit:contain;min-height:0}
.preview b{display:block;padding:8px 10px 0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
article .star{font-size:17px;line-height:1;padding-block:3px}
dialog{width:min(760px,94vw);padding:14px;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:14px}
dialog::backdrop{background:#050814bb}
dialog header{margin-bottom:12px}
#previewTitle{overflow-wrap:anywhere;flex:1}
#previewStatus:empty{display:none}
#importSource{white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;max-height:36vh;padding:12px;font:12px/1.5 monospace;background:var(--surf);border-radius:8px;direction:ltr;unicode-bidi:isolate}
#importName{font:inherit;cursor:text;min-width:0;width:100%;padding:9px;border-radius:8px;background:var(--surf);border:1px solid var(--line);color:inherit}
#transfer,#importError{overflow-wrap:anywhere}
#importer{max-height:90dvh;overflow:auto}
#versions{width:min(960px,94vw);max-height:90dvh;overflow:auto}
#versionList{max-width:100%}
#comparison>div:first-child{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:12px}
#comparison section{min-width:0;overflow-wrap:anywhere}
#comparison p{padding-left:8px}
#comparison pre{margin:0;padding:10px;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 monospace;max-height:35vh;overflow:auto;background:var(--surf);border-radius:8px}
#comparison mark{background:color-mix(in srgb,var(--acc) 22%,transparent);color:inherit}
:host{container-type:inline-size;--panel:color-mix(in srgb,var(--surf) 88%,var(--bg));--wash:color-mix(in srgb,var(--acc) 10%,var(--surf))}
h3{margin:0;font-size:15px}
svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
:host{
  --lab-y:max(4px,calc(var(--nx-control-pad-y,7px) - 2px));
  --lab-x:calc(var(--nx-control-pad-x,11px) - 1px);
  --lab-size:var(--fs-sm,12.5px);
  --lab-height:calc(1.45 * var(--lab-size) + 2 * var(--lab-y) + 2px);
}
button,select,#name,#importName{
  min-height:var(--lab-height);min-width:0;max-width:100%;
  font:500 var(--lab-size)/1.45 system-ui;padding:var(--lab-y) var(--lab-x);
}
button{display:inline-flex;justify-content:center;align-items:center;gap:5px;border-radius:var(--nx-control-radius,8px)}
button:disabled,select:disabled{cursor:default;opacity:.8;color:var(--t2);border-color:var(--line)}
:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
#name,#importName{cursor:text}
nav{gap:6px;margin:10px 0}
nav button[aria-pressed=true]{background:var(--wash);color:var(--t1)}
nav svg{color:var(--t2)}
nav [aria-pressed=true] svg{color:var(--acc)}
nav small{font-size:.86em;margin-right:6px}
.workspace{display:grid;grid-template-columns:minmax(0,1fr) minmax(314px,35%);gap:14px}
.canvas,.panel{min-width:0;display:flex;flex-direction:column;gap:10px}
.canvas .stage{flex:1;min-height:220px;height:auto}
.tools{margin:0;gap:9px;padding:0;justify-content:flex-start}
.tools label{gap:6px}
#motion{min-width:68px}
#edit{margin-left:auto}
input[type=color]{width:var(--lab-height);height:var(--lab-height);border-radius:9px;padding:3px;border:1px solid var(--line)}
input[type=color]::-webkit-color-swatch-wrapper{padding:0}
input[type=color]::-webkit-color-swatch{border:0;border-radius:5px}
.panel,#editor{background:var(--panel);border:1px solid var(--line);border-radius:13px;padding:12px}
.panel header{gap:6px}
#notice{max-width:100%;line-height:1.45}
.pair,.row{display:flex;align-items:center;gap:6px;min-width:0}
.pair>:first-child{flex:1;min-width:0;width:0}
.row{flex-wrap:wrap}
.panel :is(input,select){background:var(--bg)}
.destination{border-top:1px solid var(--line);padding-top:12px;margin-top:2px;flex:1}
.destination label{font-weight:600;margin-bottom:6px;color:var(--t1)}
#hint{margin:7px 0 0}
#apply,#testCode{background:var(--acc);color:var(--bg);border-color:transparent;font-weight:650}
#apply:hover,#testCode:hover{filter:brightness(1.1)}
#run,#store{color:var(--acc);background:var(--wash);font-weight:600}
#remove:enabled:hover{color:#e46f70}
#editor,#activePanel,#gallery{margin-top:18px}
#editor textarea{margin:10px 0;background:var(--bg)}
.stage img{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
#run:disabled{opacity:.65}
#gallery{padding-bottom:48px}
.top .row{margin-left:auto}
@container(max-width:440px){
  .top{gap:6px}
  .top h2{font-size:19px}
  .top button{padding-inline:8px}
  #importPlugin span{display:none}
}
#editor p,#galleryError:empty{margin:0}
#activePanel,#gallery{border-top:1px solid var(--line);padding-top:14px}
#placements{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
#placements .actions{margin:0;border:1px solid var(--line);border-radius:9px;padding:4px 5px 4px 10px;gap:6px;max-width:100%}
#placements small{overflow-wrap:anywhere}
#placements a{font-size:12px;padding:7px}
#placements .idle{border:0;background:var(--surf);padding:7px 10px}
#placements .live{background:var(--wash)}
#gallery .actions{margin-top:0}
#gallery h3 span{color:var(--t2);margin-left:4px;font-weight:500}
#gallery .pair{flex:1;max-width:350px}
#gallery header{justify-content:flex-start}
#favourites{margin-left:auto}
#grid{grid-template-columns:repeat(auto-fill,minmax(min(195px,100%),1fr));max-height:55vh}
#grid .empty{grid-column:1/-1;background:var(--surf);padding:14px;margin:0;border-radius:9px;font-size:13px}
.preview{display:block;padding:0 0 6px}
article .applySaved{width:100%;font-size:12px;border-top:1px solid var(--line);border-radius:0}
article .preview span{aspect-ratio:2.6}
@container(max-width:750px){
.workspace{grid-template-columns:minmax(0,1fr);gap:12px}
.canvas .stage{min-height:clamp(165px,23svh,275px)}
.panel{display:grid;grid-template-columns:1fr 1fr;gap:8px 14px}
.panel header{grid-column:1/-1}
.destination{grid-column:2;grid-row:2/4;margin:0;border:0;padding:0}
.panel>.row:last-child{grid-column:1/-1}
#gallery .pair{flex-basis:100%;max-width:none;order:3}
}
@container(max-width:610px){
:host > *{--lab-y:var(--nx-control-pad-y,7px);--lab-x:var(--nx-control-pad-x,11px);--lab-height:calc(1.45 * var(--lab-size) + 2 * var(--lab-y) + 2px)}
nav small{display:none}
nav svg{display:none}
.panel{display:flex;padding:12px}
.tools{gap:6px}
.tools select{padding-inline:6px}
#motion{min-width:55px}
.destination{padding-top:10px;border-top:1px solid var(--line)}
.destination .pair{flex-direction:row-reverse}
.panel .row:has(#copy){order:1}

#placements .actions:not(.idle){flex:1 1 100%;justify-content:space-between}
#name,#importName,textarea{font-size:16px}
#grid{grid-template-columns:repeat(2,minmax(0,1fr))}
article button:not(.preview){padding-inline:5px}
#editor{padding:10px}
}
@container(max-width:345px){
.tools{display:grid;grid-template-columns:1fr 1fr}
#edit{margin:0}
.tools label{justify-content:space-between}
nav button{padding-inline:6px}
#grid{grid-template-columns:1fr}

}
</style>
<header class="top"><h2>Plugin Lab</h2><div class="row">
<button id="myPlugins" aria-controls="gallery">My Plugins</button>
<button id="importPlugin" aria-label="Import plugin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>Import<span>plugin</span></button></div></header>
<input id="pluginFile" type="file" accept=".json,.js,application/json,text/javascript" hidden>
<p role="status" id="transfer" hidden></p>
<nav aria-label="Starter experiments"></nav>
<div class="workspace">
<section class="canvas">
<div class="stage"><output role="status"></output></div>
<div class="tools">
<button id="motion"></button>
<label>Speed <select><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label>
<label>Ink <input type="color" value="#9893ff"></label>
<button id="edit" aria-expanded="false" aria-controls="editor">Edit code</button>
</div>
</section>
<section class="panel">
<header><strong id="kind">Effect</strong><small id="notice" role="status"></small></header>
<div class="pair"><input id="name" type="text" aria-label="Experiment name" placeholder="Experiment name" maxlength="60"><button id="store">Save</button></div>
<div class="row"><button id="copy">Save a copy</button><button id="history">History</button><button id="remove">Delete</button></div>
<div class="destination">
<label for="target">Use in tracker</label>
<div class="pair"><select id="target"></select><button id="apply">Apply</button></div>
<p id="hint"></p>
</div>
<div class="row"><button id="run">Run</button><button id="exportPlugin">Export plugin</button></div>
</section>
</div>
<section id="editor" hidden>
<header><strong>Drawing function</strong><div class="row"><button id="reset">Reset code</button><button id="save">Download JS</button><button id="testCode">Run code</button></div></header>
<textarea aria-label="Drawing function" spellcheck="false" autocapitalize="off" autocorrect="off"></textarea>
<p>Ctrl / ⌘ + Enter to run. Preview uses sample titles only. Run only code you trust.</p>
</section>
<section id="activePanel">
<header><h3>In use</h3><small id="usage"></small></header>
<div id="placements">
<div id="bgTools" class="actions" hidden><small role="status" id="bgState"></small><button id="restore">Restore background</button></div>
<div id="scTools" class="actions" hidden><small role="status" id="scState"></small><button id="restoreShowcase">Restore Showcase</button></div>
<div id="coverTools" class="actions" hidden><small role="status" id="coverState"></small><button id="restoreCovers">Restore covers</button></div>
<div id="railTools" class="actions" hidden><small role="status" id="railState"></small><button id="restoreRail">Restore layout</button></div>
<div id="chartTools" class="actions" hidden><small role="status" id="chartState"></small><a style="color:var(--acc)" href="#data/dashboard">Tracker Insights</a><button id="restoreChart">Remove chart</button></div>
</div></section>
<section id="gallery">
<header><h3 tabindex="-1">Gallery <span id="count">0</span></h3>
<div class="pair"><select id="saved" aria-label="Saved experiments"></select><button id="open">Open</button></div>
<button id="favourites" aria-pressed="false">★ Favourites</button></header>
<p id="galleryError" role="status"></p>
<div id="grid"></div>
<p>Tap a thumbnail to preview trusted code. Saves and history stay in this browser. Export plugins separately from tracker backups.</p>
</section>
<dialog aria-labelledby="previewTitle">
<header><strong id="previewTitle"></strong><button id="previewMotion"></button><button id="closePreview">Close</button></header>
<div class="stage"><span id="previewStatus" role="status"></span></div>
</dialog>
<dialog id="versions" aria-labelledby="versionsTitle">
<header><strong id="versionsTitle">Version history</strong><button id="closeVersions">Close</button></header>
<select id="versionList" aria-label="Earlier save"></select>
<p id="versionNote" role="status"></p>
<div id="comparison" hidden>
<div><section><strong>Earlier save</strong><p id="pastMeta"></p><pre tabindex="0" id="pastCode"></pre></section>
<section><strong id="currentStamp"></strong><p id="currentMeta"></p><pre tabindex="0" id="currentCode"></pre></section></div>
<div class="actions"><button id="previewVersion">Preview earlier</button><button id="exportVersion">Export earlier</button><button id="restoreVersion">Restore version</button></div>
<p>Last ${limit} earlier saves on this device. Preview runs code. Only preview drawings you trust.</p>
</div></dialog>
<dialog id="importer" aria-labelledby="importTitle">
<header><strong id="importTitle">Review plugin</strong><small id="importMeta"></small></header>
<p>Import creates a separate save. Only run code you trust.</p>
<label>Name <input id="importName" maxlength="60"></label>
<div class="actions"><label>Type <select id="importType"><option value="">Choose type</option><option value="0">Effect</option><option value="1">Chart</option><option value="2">Layout</option></select></label></div>
<pre id="importSource" tabindex="0"></pre><p id="importError" role="alert"></p>
<div class="actions"><button id="addPlugin">Add to gallery</button><button id="cancelImport">Cancel</button></div>
</dialog>`

export function renderLab(host,signal){
  if(host.querySelector('.lab-root'))return
  const root=document.createElement('div')
  root.className='lab-root'
  const ui=root.attachShadow({mode:'open'})
  ui.innerHTML=layout
  host.replaceChildren(root)
  const listeners=new AbortController()
  mountVisualCheck(root,listeners.signal)
  const get=s=>ui.querySelector(s)
  const source=get('textarea'), status=get('output'), motion=get('#motion')
  const drafts=examples.map(e=>e.draw.toString())
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let id=0, frame, port, visible=true
  const gallery=get('#gallery'), grid=get('#grid'), filter=get('#favourites'), dialog=get('dialog')
  let quickPort, onlyStars=false
  function showPreview(row){
    const stage=get('dialog .stage'), message=get('#previewStatus')
    const next=document.createElement('iframe')
    next.title=row.name+' quick preview'
    next.setAttribute('sandbox','allow-scripts')
    next.referrerPolicy='no-referrer'
    const channel=new MessageChannel()
    quickPort=channel.port1
    message.textContent='Starting…'
    quickPort.onmessage=({data})=>{
      if(!next.isConnected)return
      message.textContent=data||''
      if(data)next.remove()
    }
    let animate=!matchMedia('(prefers-reduced-motion: reduce)').matches
    const options=()=>({playing:animate,accent:row.ink,speed:Number(row.speed)})
    const toggle=get('#previewMotion')
    toggle.textContent=animate?'Pause':'Play'
    toggle.onclick=()=>{
      animate=!animate
      toggle.textContent=animate?'Pause':'Play'
      quickPort.postMessage(options())
    }
    next.onload=()=>{
      if(next.isConnected)next.contentWindow.postMessage({...options(),source:row.code},'*',[channel.port2])
    }
    get('#previewTitle').textContent=row.name
    next.srcdoc=documentSource
    dialog.showModal()
    update()
    stage.prepend(next)
  }
  get('#closePreview').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    quickPort?.close()
    get('dialog iframe')?.remove()
    update()
  }
  for(const target of targets){
    const showcase=target.target==='showcase'
    const library=target.target==='library',chart=target.target==='chart'
    const covers=target.target==='covers'
    const prefix=covers?'#cover':chart?'#chart':library?'#rail':showcase?'#sc':'#bg'
    const restore=get(covers?'#restoreCovers':chart?'#restoreChart':library?'#restoreRail':showcase?'#restoreShowcase':'#restore')
    function state(event){
      const message=event?.detail||''
      const box=get(prefix+'Tools')
      box.hidden=false
      box.classList.toggle('idle',!message&&!target.active&&!target.starting)
      box.classList.toggle('live',!!target.active)
      if(chart)box.querySelector('a').hidden=!target.active
      get('#usage').textContent=targets.filter(t=>t.active).length+' of '+targets.length+' active'
      restore.hidden=!target.active&&!target.starting
      const hint=showcase&&document.getElementById('sc_stage').hidden?' · Add images to see it':''
      get(prefix+'State').textContent=message||(target.active?target.label+' · '+target.active.name+hint:target.starting?'Starting '+target.label+'…':target.label+' · Off')
    }
    restore.onclick=()=>target.clear()
    window.addEventListener('lab-'+target.target+'-state',state,{signal:listeners.signal})
    state()
  }
  function paintGallery(){
    get('#count').textContent=records.length
    grid.replaceChildren()
    filter.disabled=picker.disabled=!records.length
    if(!records.length){
      onlyStars=false
      filter.setAttribute('aria-pressed','false')
    }
    const rows=records.filter(row=>!onlyStars||row.favourite)
    if(!rows.length){
      const empty=document.createElement('p')
      empty.className='empty'
      empty.textContent=onlyStars?'No favourites yet. Turn off Favourites and star a saved plugin.':'Your gallery is empty. Save any starter above or import a plugin.'
      grid.append(empty)
      return
    }
    for(const row of rows){
      const card=document.createElement('article')
      card.innerHTML='<button class="preview"><span></span><b></b></button><div><button class="load">Edit</button><button class="star"></button></div>'
      const [previewButton,load,star]=card.querySelectorAll('button')
      const tile=card.querySelector('span')
      const download=document.createElement('button')
      download.textContent='Export'
      download.setAttribute('aria-label','Export '+row.name)
      download.onclick=()=>exportPlugin(row)
      star.before(download)
      if(row.thumbnail){
        const image=new Image()
        image.alt=''
        image.loading='lazy'
        image.src=row.thumbnail
        tile.append(image)
      }else tile.textContent=examples[row.index].type+' · No snapshot'
      card.querySelector('b').textContent=row.name
      previewButton.setAttribute('aria-label','Preview '+row.name)
      previewButton.onclick=()=>showPreview(row)
      load.setAttribute('aria-label','Edit '+row.name)
      load.onclick=()=>{
        if(busy)return
        picker.value=row.id
        if(openSave()){
          if(get('#editor').hidden)get('#edit').click()
          source.focus({preventScroll:true})
          get('#editor').scrollIntoView({block:'nearest'})
        }
      }
      star.textContent=row.favourite?'★':'☆'
      star.setAttribute('aria-label','Favourite '+row.name)
      star.setAttribute('aria-pressed',String(!!row.favourite))
      star.onclick=()=>refresh({previous:row,next:{...row,favourite:!row.favourite,revision:row.revision+1},star:true})
      for(const target of targets){
        const library=target.target==='library',chart=target.target==='chart'
        if(row.index!==(chart?1:library?2:0))continue
        const apply=document.createElement('button')
        apply.textContent=target.target==='covers'?'Apply to covers':chart?'Apply to Insights':library?'Apply to library':target.target==='showcase'?'Apply to Showcase':'Apply as background'
        apply.className='applySaved'
        apply.onclick=()=>{if(!busy&&approve(target,row.name))target.apply(row)}
        card.append(apply)
      }
      grid.append(card)
    }
  }
  function showAllPlugins(){
    if(onlyStars){
      onlyStars=false
      filter.setAttribute('aria-pressed','false')
      paintGallery()
    }
    grid.scrollTop=0
    get('#gallery h3').focus({preventScroll:true})
    gallery.style.scrollMarginTop=((document.getElementById("nav")?.offsetHeight||0)+8)+"px"
    gallery.scrollIntoView({block:'start'})
  }
  get('#myPlugins').onclick=showAllPlugins
  filter.onclick=()=>{
    onlyStars=!onlyStars
    filter.setAttribute('aria-pressed',String(onlyStars))
    paintGallery()
  }
  let runningCode, resolveSnapshot
  function snapshot(values){
    if(!port||runningCode!==values.code)return Promise.resolve(null)
    return new Promise(resolve=>{
      const timer=setTimeout(()=>finish(null),450)
      function finish(image){
        clearTimeout(timer)
        resolveSnapshot=null
        resolve(image)
      }
      resolveSnapshot=finish
      port.postMessage({snapshot:true})
    })
  }
  function settings(){
    return {playing:playing&&visible&&!dialog.open,accent:get('input[type=color]').value,speed:Number(get('.tools select').value)}
  }
  function update(){
    motion.textContent=playing?'Pause':'Play'
    port?.postMessage(settings())
  }
  function stop(){
    resolveSnapshot?.(null)
    runningCode=null
    port?.close()
    frame?.remove()
    frame=port=null
    get('.canvas .stage img')?.remove()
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
      if(data&&typeof data==='object'){resolveSnapshot?.(data.thumbnail);return}
      if(!data)runningCode=code
      status.className=data?'error':''
      status.textContent=data||'Sample · '+examples[id].type
      if(data)stop()
    }
    const code=source.value
    next.onload=()=>{
      if(next.isConnected)next.contentWindow.postMessage({...settings(),source:code},'*',[channel.port2])
    }
    next.srcdoc=documentSource
    get('output').parentElement.prepend(next)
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
  const destination=get('#target')
  const hints={
    background:'Behind the tracker, without changing your theme.',
    showcase:'Behind the images in your Showcase carousel.',
    covers:'A light overlay on visible covers. Your images stay intact.',
    library:'A filmstrip above your library with up to four covers.',
    chart:'Choose titles and data in Tracker Insights after applying.'
  }
  function approve(target,title){
    const access=target.target==='chart'?'Choose up to four titles in Insights. Only the selected view is shared. Names are optional. ':
      target.target==='library'?'The layout receives up to four title names, chapters and cover thumbnails at a time. ':''
    return confirm(access+'Run “'+title+'” in '+target.label+' on this device, including after reload? Only apply code you trust.')
  }
  function destinations(){
    const choices=targets.filter(t=>id===(t.target==='chart'?1:t.target==='library'?2:0))
    const prior=destination.value
    destination.replaceChildren(...choices.map(t=>new Option(t.target==='chart'?'Insights':t.label,t.target)))
    if(choices.some(t=>t.target===prior))destination.value=prior
    get('#kind').textContent=examples[id].type
    destination.onchange()
  }
  destination.onchange=()=>{get('#hint').textContent=hints[destination.value]}
  get('#apply').onclick=async()=>{
    const target=targets.find(t=>t.target===destination.value)
    if(busy||!target)return
    const needsSave=!active||modified()
    if(!name.value.trim()){notice.textContent='Enter a name first.';name.focus();return}
    if(!approve(target,name.value.trim()))return
    if(needsSave&&!(await save(false)))return
    if(root.isConnected&&active&&!modified())target.apply(active)
  }
  function controls(){
    get('#store').textContent=active?'Update':'Save'
    get('#apply').textContent=!active?'Save & apply':modified()?'Update & apply':'Apply'
    get('#open').disabled=busy||!picker.value
    for(const selector of ['#store','#apply','#importPlugin','#addPlugin'])get(selector).disabled=busy
    for(const selector of ['#copy','#history','#remove'])get(selector).disabled=busy||!active
  }
  function changed(){
    controls()
    notice.textContent=modified()||!active?'Unsaved changes':'Saved locally'
  }
  async function refresh(change){
    if(busy)return
    busy=true
    controls()
    try{
      get('#galleryError').textContent=''
      const selected=picker.value
      if(change?.next&&!change.star&&!change.imported&&!change.restore){
        const row=change.next
        const prior=active?.code===row.code&&active.ink===row.ink?active.thumbnail:null
        row.thumbnail=await snapshot(row)||prior||null
      }
      records=await experiments(change)
      records.sort((a,b)=>b.updated-a.updated)
      picker.replaceChildren(new Option(records.length?'Choose a save':'No saves yet',''))
      for(const row of records)picker.add(new Option(row.name+' · '+examples[row.index].type,row.id))
      if(!change&&!active&&name.value===examples[id].name)name.value=uniqueName(name.value,records)
      if(change?.next&&!change.star&&onlyStars&&!change.next.favourite){
        onlyStars=false
        filter.setAttribute('aria-pressed','false')
      }
      paintGallery()
      if(change?.imported){
        picker.value=selected
        return true
      }
      if(change?.star){
        if(active?.id===change.previous.id&&active.revision===change.previous.revision)active=change.next
        picker.value=selected
      }else if(change){
        const old=change.previous
        if(old&&
          (!change.next||['code','ink','speed'].some(key=>change.next[key]!==old[key])))
          for(const target of targets)if(target.uses(old.id))target.clear(change.next?'Drawing changed. Apply again to use the new version.':target.label+' restored.')
        active=change.next
        if(active){
          if(!change.previous&&drafts[id]===active.code)drafts[id]=examples[id].draw.toString()
          picker.value=active.id
          if(change.restore)loadEditor(active)
          changed()
        }else{
          drafts[id]=source.value
          notice.textContent='Save deleted. Code remains in the editor.'
        }
        highlight()
        return true
      }
    }catch(error){
      notice.textContent=error?.message==='Conflict'
        ?'This save changed in another tab. Save a copy or reload.'
        :'Local storage unavailable. Download JS to keep your code.'
      get('#galleryError').textContent=notice.textContent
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
    const next={...values,favourite:!!previous?.favourite,id:previous?.id||crypto.randomUUID(),updated:Date.now(),revision:(previous?.revision||0)+1}
    return refresh({previous,next})
  }
  const versions=historyDialog(get,{
    read:id=>experiments(null,id),preview:showPreview,download:exportPlugin,
    restore(previous,row){
      if(previous!==active||modified()||busy)return false
      const next={...row,favourite:previous.favourite,revision:previous.revision+1,updated:Date.now()}
      return refresh({previous,next,restore:true})
    }
  })
  get('#history').onclick=()=>versions(active,modified())
  get('#store').onclick=()=>save(false)
  get('#copy').onclick=()=>save(true)
  get('#remove').onclick=()=>{
    if(active&&confirm('Delete “'+active.name+'” and all its versions from this browser?'))refresh({previous:active,next:null})
  }
  name.onkeydown=e=>e.stopPropagation()
  name.oninput=changed
  picker.onchange=controls
  get('#open').onclick=()=>{if(openSave())get('.workspace').scrollIntoView({block:'nearest'})}
  function openSave(){
    const row=records.find(item=>item.id===picker.value)
    if(!row||busy||(modified()&&!confirm('Discard unsaved changes to this experiment?')))return
    return loadEditor(row)
  }
  function loadEditor(row){
    stop()
    active=row
    id=row.index
    source.value=row.code
    name.value=row.name
    get('input[type=color]').value=row.ink
    get('.tools select').value=row.speed
    status.className=''
    if(row.thumbnail){
      const still=document.createElement('img')
      still.alt=''
      still.src=row.thumbnail
      status.parentElement.prepend(still)
    }
    status.textContent='Press Run to preview this save.'
    notice.textContent='Saved locally'
    highlight()
    controls()
    return true
  }
  function highlight(){
    destinations()
    get('nav').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===id&&!active)))
  }
  function choose(index){
    if(busy||(modified()&&!confirm('Discard unsaved changes to this experiment?')))return
    active=null
    name.value=uniqueName(examples[index].name,records)
    notice.textContent='Starter'
    controls()
    id=index
    source.value=drafts[id]
    highlight()
    run()
  }
  examples.forEach((example,index)=>{
    const b=document.createElement('button')
    const path=['M2 8q5-6 10 0t10 0M2 13q5-6 10 0t10 0M2 18q5-6 10 0t10 0','M12 2 22 12 12 22 2 12ZM12 6l6 6-6 3-4-3ZM12 2v20M2 12h20','M7 4h10v16H7zM3 6v12M21 6v12'][index]
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg><span><small>'+example.type+'</small>'+example.name+'</span>'
    b.onclick=()=>choose(index)
    get('nav').append(b)
  })
  source.onkeydown=e=>{
    e.stopPropagation()
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();run()}
  }
  source.oninput=()=>{if(!active)drafts[id]=source.value;changed()}
  get('#testCode').onclick=get('#run').onclick=()=>{
    run()
    get('.canvas').scrollIntoView({block:'nearest'})
  }
  get('#reset').onclick=()=>{
    if(source.value!==examples[id].draw.toString()&&!confirm('Discard edits to this drawing?'))return
    source.value=examples[id].draw.toString()
    source.oninput()
    run()
  }
  const importer=get('#importer'), fileInput=get('#pluginFile'), feedback=get('#transfer')
  const importName=get('#importName'), importType=get('#importType'), commit=get('#addPlugin')
  let incoming
  function report(text){
    feedback.textContent=text
    feedback.hidden=!text
  }
  function exportPlugin(row){
    try{
      const text=encodePlugin(row)
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}))
      link.download=(row.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60)||'drawing')+'.plugin.json'
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),1000)
      report('')
    }catch(error){report(error.message);notice.textContent=error.message}
  }
  get('#exportPlugin').onclick=()=>exportPlugin({...current(),name:name.value.trim()||examples[id].name})
  get('#importPlugin').onclick=()=>fileInput.click()
  fileInput.onchange=async()=>{
    const file=fileInput.files[0]
    fileInput.value=''
    if(!file)return
    report('')
    try{
      incoming=await readPlugin(file)
      if(!root.isConnected)return
      importName.value=uniqueName(incoming.name,records)
      importType.value=incoming.raw?'':String(incoming.index)
      importType.disabled=!incoming.raw
      get('#importSource').textContent=incoming.code
      get('#importMeta').textContent=incoming.ink+' · '+Number(incoming.speed)+'×'
      get('#importError').textContent=''
      importer.showModal()
    }catch(error){report(error.message)}
  }
  get('#cancelImport').onclick=()=>importer.close()
  importer.onclose=()=>{incoming=null;get('#importSource').textContent=''}
  importName.onkeydown=e=>e.stopPropagation()
  commit.onclick=async()=>{
    if(!incoming||busy)return
    const index=Number(importType.value)
    if(!importType.value){get('#importError').textContent='Choose the drawing type.';return}
    const next={name:uniqueName(importName.value.trim(),records),index,ink:incoming.ink,
      speed:incoming.speed,code:incoming.code,favourite:false,revision:1,id:crypto.randomUUID(),updated:Date.now()}
    try{encodePlugin(next)}catch(error){get('#importError').textContent=error.message;return}
    const added=await refresh({next,imported:true})
    if(!added){get('#importError').textContent='Could not save the plugin locally.';return}
    importer.close()
    showAllPlugins()
    report('Added “'+next.name+'” to the gallery. Choose Edit to inspect it before running.')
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
    get('#edit').textContent=editor.hidden?'Edit code':'Hide code'
    if(!editor.hidden)editor.scrollIntoView({block:'nearest'})
  }
  motion.onclick=()=>{playing=!playing;update()}
  get('.tools select').onchange=get('input[type=color]').oninput=()=>{update();changed()}
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    update()
  })
  observer.observe(get('output').parentElement)
  const sidebar=document.getElementById('dp_nav')
  const fitNav=new ResizeObserver(()=>{
    const current=sidebar.querySelector('[aria-current="page"]')
    if(current&&sidebar.scrollWidth>sidebar.clientWidth){
      sidebar.scrollLeft+=current.getBoundingClientRect().left-sidebar.getBoundingClientRect().left-(sidebar.clientWidth-current.offsetWidth)/2
    }
  })
  if(sidebar)fitNav.observe(sidebar)
  function dispose(){fitNav.disconnect();listeners.abort();observer.disconnect();quickPort?.close();stop();root.remove()}
  if(signal)signal.addEventListener('abort',dispose,{once:true})
  else window.addEventListener('hashchange',dispose,{once:true})
  update()
  choose(0)
  refresh()
}
