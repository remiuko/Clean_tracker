const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
let pending;
async function catalogue(){
  const res=await fetch(new URL('../../../assets/title-links.json?v=7',import.meta.url));
  if(!res.ok)throw Error('Catalogue unavailable');
  const names=new Map(),alternate=new Map(),ani=new Map(),books=new Map();
  for(const [id,title,al,aliases,related] of await res.json()){
    books.set(id,{title,related});
    if(al)ani.set(al,id);
    names.set(norm(title),id);
    for(const a of aliases){
      const key=norm(a);
      alternate.set(key,alternate.has(key)&&alternate.get(key)!==id?null:id);
    }
  }
  return {books,match:m=>ani.get(+m.al)||names.get(norm(m.title))||alternate.get(norm(m.title))};
}
export async function show(host,current,list){
  const status=host.querySelector('div');
  try{
    const {books,match}=await (pending??=catalogue());
    if(!host.isConnected)return;
    const id=match(current),book=books.get(id);
    if(!book){status.textContent='No catalogue match for this title yet.';return}
    const shelf=new Map(list.map((t,i)=>[match(t),i]));
    const link=(label,key)=>{
      const a=document.createElement('a');
      a.textContent=label;
      if(key!==id&&shelf.has(key))a.href=titleLink(list[shelf.get(key)]);
      else{
        a.href='https://remiuko.github.io/Title-graph-/?v=7&title='+key;
        a.target='_blank';a.rel='noopener noreferrer';
      }
      return a;
    };
    status.replaceChildren(link('Explore '+book.title+' in Title Graph ↗',id));
    host.querySelector('summary').textContent='Related titles · '+book.related.length;
    for(const [key,reason] of book.related.slice().sort(([a],[b])=>Number(shelf.has(b))-Number(shelf.has(a)))){
      const a=link(books.get(key).title+(shelf.has(key)?'':' ↗'),key);
      const note=document.createElement('small');
      note.textContent=reason;a.append(note);status.append(a);
    }
  }catch{
    pending=null;status.textContent='Couldn’t load connections. Reopen to retry.';
    host.dataset.retry='1';
  }
}
