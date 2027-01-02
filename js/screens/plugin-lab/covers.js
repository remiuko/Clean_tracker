// One shared drawing for all visible covers. Artwork never enters the frame.
export function mountCovers(setVisible){
  const list=document.getElementById('list')
  const cards=new Map()
  const visible=new Set()
  let latest
  function paint(canvas){
    if(!latest)return
    const ctx=canvas.getContext('2d')
    ctx.globalCompositeOperation='copy'
    ctx.drawImage(latest,0,0)
  }
  const viewport=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!cards.has(target))continue
      const old=cards.get(target)
      if(isIntersecting&&!old){
        const canvas=document.createElement('canvas')
        canvas.width=192
        canvas.height=288
        canvas.className='lab-cover'
        canvas.setAttribute('aria-hidden','true')
        canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.24'
        target.insertBefore(canvas,target.querySelector('.bd'))
        cards.set(target,canvas)
        visible.add(canvas)
        paint(canvas)
      }else if(!isIntersecting&&old){
        visible.delete(old)
        old.remove()
        cards.set(target,null)
      }
    }
    sync()
  })
  function sync(){
    setVisible(visible.size>0)
  }
  function reconcile(){
    for(const [cover,canvas] of cards){
      if(list.contains(cover))continue
      viewport.unobserve(cover)
      visible.delete(canvas)
      canvas?.remove()
      cards.delete(cover)
    }
    for(const cover of list.querySelectorAll(':scope > article > .cv')){
      if(cards.has(cover))continue
      cards.set(cover,null)
      viewport.observe(cover)
    }
    sync()
  }
  const observer=new MutationObserver(reconcile)
  observer.observe(list,{childList:true})
  reconcile()
  return {
    update(bitmap){
      latest?.close()
      latest=bitmap
      for(const canvas of visible)paint(canvas)
    },
    dispose(){
      observer.disconnect()
      viewport.disconnect()
      latest?.close()
      for(const canvas of cards.values())canvas?.remove()
      visible.clear()
      cards.clear()
    }
  }
}
