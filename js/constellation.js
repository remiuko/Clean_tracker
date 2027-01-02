const site='https://remiuko.github.io/Title-graph-/?v=7';

export function snapshot(items){
  return items.map(m=>{
    const reviews=revs(m);
    const tags=k=>[...new Set(reviews.flatMap(r=>r[k]||[]))];
    return {title:m.title,al:+m.al||0,type:m.typeOverride||autoType(m),genres:GS(m),
      backlog:m.status==='Backlog',score:avg(m),good:tags('good'),bad:tags('bad')};
  });
}

export function renderMap(host,signal){
  if(host.querySelector('iframe'))return;
  const local=['localhost','127.0.0.1'].includes(location.hostname);
  const url=local?new URL('/Title-graph-/?v=7',location.origin).href:site;
  const same=location.origin===new URL(url).origin;
  const items=list.slice();
  const rows=snapshot(items);
  host.innerHTML=`<iframe title="Title Graph" allow="fullscreen" referrerpolicy="no-referrer"></iframe>
    <div class="graph-foot"><span role="status">Opening Title Graph…</span>
    <a href="${site}" target="_blank" rel="noopener noreferrer">Explore catalogue ↗</a></div>`;
  const frame=host.querySelector('iframe'),foot=host.querySelector('.graph-foot'),status=host.querySelector('span');
  let port;
  const timer=setTimeout(()=>{status.textContent='Graph unavailable. Try the catalogue in a new tab.'},20000);
  function leave(){
    if(!signal&&location.hash==='#data/constellation')return;
    frame.onload=null;
    clearTimeout(timer);port?.close();host.replaceChildren();
    removeEventListener('hashchange',leave);
  }
  if(signal)signal.addEventListener('abort',leave,{once:true});
  else addEventListener('hashchange',leave);
  frame.onload=()=>{
    if(!same){
      clearTimeout(timer);status.textContent='Catalogue only on this host.';return;
    }
    port?.close();
    const channel=new MessageChannel();
    port=channel.port1;
    port.onmessage=({data})=>{
      if(data?.ready){
        clearTimeout(timer);
        status.textContent=rows.length?'All shelves · Compared on this device':'Catalogue · Add a title to compare your shelves';
      }
      if(Number.isInteger(data?.open)){
        const i=list.indexOf(items[data.open]);
        if(i>=0)location.hash=titleLink(list[i]);
      }
    };
    frame.contentWindow.postMessage({type:'tracker-graph-v1',rows},location.origin,[channel.port2]);
  };
  frame.src=url+(same?'&embed=1':'');
  if(!rows.length||!same||!window.BroadcastChannel||!crypto.randomUUID)return;
  const link=document.createElement('a');
  link.textContent='My titles + links ↗';
  link.href=url;link.target='_blank';link.rel='noopener noreferrer';
  link.onclick=()=>{
    const id=crypto.randomUUID();
    const channel=new BroadcastChannel('title-graph-'+id);
    link.href=url+'#shelf='+id;
    const timer=setTimeout(()=>channel.close(),30000);
    channel.onmessage=({data})=>{
      if(data!=='ready-v1')return;
      clearTimeout(timer);channel.postMessage({version:1,rows});channel.close();link.href=url;
    };
  };
  foot.append(link);
}
