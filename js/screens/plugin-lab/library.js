// Tracker owns navigation and images. Only send reduced pixels and display fields.
async function coverBitmap(src){
  if(!/^data:image\/(jpeg|jpg|png|webp|gif|avif);/i.test(src))return null
  try{
    const image=new Image()
    image.src=src
    await image.decode()
    const canvas=document.createElement('canvas')
    canvas.width=200
    canvas.height=300
    const scale=Math.max(canvas.width/image.width,canvas.height/image.height)
    const w=image.width*scale,h=image.height*scale
    canvas.getContext('2d').drawImage(image,(200-w)/2,(300-h)/2,w,h)
    return await createImageBitmap(canvas)
  }catch{return null}
}

export function prepareRail(layer,frame){
  const root=layer.attachShadow({mode:'open'})
  root.innerHTML=`
    <style>
      :host{display:block;margin:12px 0 18px;min-width:0}
      :host([hidden]){display:none!important}
      header{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:8px}
      strong{flex:1;min-width:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      button,a{font:inherit;font-size:13px;color:inherit;cursor:pointer}
      button{border:1px solid var(--line);background:var(--surf);border-radius:8px;padding:7px 10px}
      span{font-size:12px;color:var(--t2);font-variant-numeric:tabular-nums}
      button:disabled{opacity:.4;cursor:default}
      .stage{position:relative;--height:clamp(210px,38vw,330px);height:var(--height);border-radius:12px;overflow:hidden;background:#0b1120}
      iframe{display:block;pointer-events:none}
      nav{position:absolute;inset:0;display:flex;width:min(calc(100% / (var(--n) + .28) * var(--n)),calc(var(--height) * .47 * var(--n)));margin:auto}
      a{flex:1;min-width:0;outline-offset:-4px}
      a:focus-visible{outline:2px solid var(--acc)}
    </style>
    <header><strong></strong><span aria-live="polite"></span>
      <button aria-label="Previous titles">‹</button><button aria-label="Next titles">›</button>
      <button>Restore layout</button></header>
    <div class="stage"><nav aria-label="Open a title"></nav></div>`
  const links=root.querySelector('nav')
  links.before(frame)
  document.getElementById('list').before(layer)
}

export function mountRail(layer,port,name,restore){
  const root=layer.shadowRoot
  const links=root.querySelector('nav')
  const [prev,next,reset]=root.querySelectorAll('button')
  root.querySelector('strong').textContent=name
  reset.onclick=restore
  let offset=0,filter,revision=0,last
  function render(){
    const page=window.trackerRailPage(offset,filter)
    offset=page.offset
    filter=page.filter
    const {total,items}=page
    layer.hidden=!items.length
    if(last&&last.offset===offset&&last.total===total&&last.items.length===items.length&&
      items.every((item,i)=>Object.keys(item).every(k=>item[k]===last.items[i][k])))return
    last=page
    const ticket=++revision
    links.replaceChildren()
    if(!items.length)return
    links.style.setProperty('--n',items.length)
    prev.disabled=!offset
    next.disabled=offset+items.length>=total
    root.querySelector('span').textContent=(offset+1)+'–'+(offset+items.length)+' / '+total
    const books=items.map(({title,read,index},i)=>{
      const link=document.createElement('a')
      link.href=titleLink(list[index])
      link.setAttribute('aria-label',title+' · Chapter '+read)
      const focus=()=>port.postMessage({focus:(i+.5)/items.length})
      link.onpointerenter=link.onfocus=focus
      links.append(link)
      return {title,read}
    })
    port.postMessage({books})
    Promise.all(items.map(item=>loadThumb(item.cover).then(coverBitmap))).then(images=>{
      const bitmaps=images.filter(Boolean)
      if(ticket!==revision){bitmaps.forEach(image=>image.close());return}
      if(bitmaps.length)port.postMessage({keepFocus:true,books:books.map((book,i)=>({...book,cover:images[i]}))},bitmaps)
    })
  }
  prev.onclick=()=>{offset-=4;render()}
  next.onclick=()=>{offset+=4;render()}
  window.addEventListener('tracker-rail-update',render)
  render()
  return ()=>{revision++;last=null;window.removeEventListener('tracker-rail-update',render)}
}
