// History shares the save transaction but stays out of gallery and startup reads.
export const limit=20
const fields=['name','ink','speed','code']
const range=id=>IDBKeyRange.bound([id,0],[id,Infinity])
export function archive(store,previous,next){
  const keys=range(previous.id)
  if(!next)return store.delete(keys)
  if(!fields.some(key=>previous[key]!==next[key]))return
  store.add(previous)
  const request=store.getAllKeys(keys)
  request.onsuccess=()=>{
    for(const key of request.result.slice(0,-limit))store.delete(key)
  }
}
export function readHistory(store,id){
  return store.getAll(range(id))
}

// Mark the changed span without building a quadratic diff for large drawings.
function compare(before,after,left,right){
  let start=0,end=0
  const length=Math.min(before.length,after.length)
  while(start<length&&before[start]===after[start])start++
  while(end<length-start&&before.at(-1-end)===after.at(-1-end))end++
  for(const [element,text] of [[left,before],[right,after]]){
    const mark=document.createElement('mark')
    mark.textContent=text.slice(start,text.length-end)
    element.replaceChildren(text.slice(0,start),mark,text.slice(text.length-end))
    element.scrollTop=0
  }
}
export function historyDialog(get,{read,preview,download,restore}){
  const dialog=get('#versions'),select=get('#versionList'),message=get('#versionNote')
  const button=get('#restoreVersion'),panel=get('#comparison')
  const stamp=row=>new Date(row.updated).toLocaleString()
  function describe(element,row){
    element.textContent=row.name+' · '+row.ink+' · '+Number(row.speed)+'×'
    element.style.borderLeft='4px solid '+row.ink
  }
  let ticket=0
  dialog.onclose=()=>{
    ticket++
    select.onchange=button.onclick=get('#previewVersion').onclick=get('#exportVersion').onclick=null
    for(const pre of panel.querySelectorAll('pre'))pre.replaceChildren()
  }
  get('#closeVersions').onclick=()=>dialog.close()
  return async(current,dirty)=>{
    const session=++ticket
    panel.hidden=select.hidden=true
    message.textContent='Loading history…'
    dialog.showModal()
    try{
      const rows=(await read(current.id)).reverse()
      if(session!==ticket||!dialog.open)return
      if(!rows.length){
        message.textContent='No earlier versions yet. Update this save to keep its previous version here.'
        return
      }
      select.replaceChildren(...rows.map((row,i)=>new Option(stamp(row)+' · '+row.name,i)))
      panel.hidden=select.hidden=false
      get('#currentStamp').textContent='Current save · '+stamp(current)
      describe(get('#currentMeta'),current)
      select.onchange=()=>{
        const row=rows[select.selectedIndex]
        const changes=fields.filter(key=>row[key]!==current[key])
        describe(get('#pastMeta'),row)
        compare(row.code,current.code,get('#pastCode'),get('#currentCode'))
        message.textContent=(changes.length?'Changed '+changes.join(', ')+'.':'Matches the current save.')+
          (dirty?' Save or discard your edits before restoring.':'')
        button.disabled=dirty||!changes.length
        get('#previewVersion').onclick=()=>preview(row)
        get('#exportVersion').onclick=()=>download(row)
        button.onclick=async()=>{
          if(!confirm('Restore “'+row.name+'” from '+stamp(row)+'? Your current save moves into history. Changed drawings need approval again.'))return
          button.disabled=select.disabled=true
          const ok=await restore(current,row)
          select.disabled=false
          if(session!==ticket)return
          if(ok)dialog.close()
          else message.textContent='Restore failed. Close history and check the editor message.'
        }
      }
      select.onchange()
    }catch{message.textContent='Unable to read version history.'}
  }
}
