/* Showcase images: order, small and medium copies, and what is loaded. */
/* ---- Showcase carousel ---- */

const SC={ n: 0,i: 0,items: [],sig: '',w: 0,hold: 0,t: null,manage: false,bg: 0 };
effectLoop.busyWhile(() => SC.drag||SC.goal!=null);

const scAll=() => {
  try {
    const j=JSON.parse(covers.showcase||'[]');
    return Array.isArray(j)? j.filter(x => x&&/^[\w-]+$/.test(x.id)&&x.w>0&&x.h>0&&/^data:image\//.test(covers[x.id+'t']||'')):[]
  } catch(e) {
    return []
  }
};
/* each image belongs to one page (tracker); the All page shows every image */
const scVis=x => !window.TRK||TRK.showOk(x);
const scMan=() => scAll().filter(scVis);
const scSave=m => {
  const keep=scAll().filter(x => !scVis(x)),dk=window.TRK? TRK.def():'';
  return putCover('showcase',JSON.stringify([...keep,...m.map(({ id,w,h,k }) => ({ id,w,h,k: k||dk }))]))
};

shareData('showcase',{ keys: [],
  read: () => { try { const j=JSON.parse(covers.showcase||'[]'); return Array.isArray(j)? j:[] } catch(_) { return [] } },
  async write(next) {
    const stay=new Set(next.map(x => x.id)),gone=this.read().filter(x => !stay.has(x.id));
    await putCover('showcase',JSON.stringify(next));
    await removePictures(gone.flatMap(x => ['','t','s','m'].map(end => x.id+end)))
  } });

const thumbOf=im => {
  const c=document.createElement('canvas'),mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),k=Math.min(1,Math.max(560/mx,320/mn));
  c.width=Math.max(1,Math.round(im.width*k));
  c.height=Math.max(1,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.72)
};

const softOf=im => {
  const c=document.createElement('canvas'),mn=Math.min(im.width,im.height),k=Math.min(1,56/mn);
  c.width=Math.max(8,Math.round(im.width*k));
  c.height=Math.max(8,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.imageSmoothingQuality='high';
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.6)
},scPend=new Set();

const midOf=im => {
  const mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),k=Math.min(1,1900/mx,Math.max(760/mx,700/mn)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(im.width*k));
  c.height=Math.max(1,Math.round(im.height*k));
  const x=c.getContext('2d');
  x.fillStyle='#fff';
  x.fillRect(0,0,c.width,c.height);
  x.imageSmoothingQuality='high';
  x.drawImage(im,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.82)
},scMidPend=new Set();

// A restored library may be missing dozens of Showcase previews. Decode
// only one at a time and never compete with a gesture for the next frame.
let midBusy=false;
function nextMid(){
  if(midBusy||!scMidPend.size||renderActivity.paused)return;
  midBusy=true;
  const process=async()=>{
    try{
      if(renderActivity.paused)return;
      if(SC.drag||SC.goal!=null)return;
      const id=scMidPend.values().next().value;
      scMidPend.delete(id);
      const src=covers[id]||covers[id+'t'];
      if(!src||covers[id+'m'])return;
      const im=await decodeCover(src);
      if((covers[id]||covers[id+'t'])!==src)return;
      if(renderActivity.paused||SC.drag||SC.goal!=null)scMidPend.add(id);
      else await putCover(id+'m',midOf(im),scRefresh)
    }catch(_){ /* Keep the existing small preview. */ }
    finally{
      midBusy=false;
      if(!SC.drag&&SC.goal==null)nextMid()
    }
  };
  if(window.requestIdleCallback)requestIdleCallback(process,{timeout:900});
  else setTimeout(process,80)
}
addEventListener('shelf-render-activity',nextMid);

function ensureSoft(x) {
  if(covers[x.id+'s']||scPend.has(x.id)) return;
  scPend.add(x.id);
  const im=new Image();
  im.onload=() => putCover(x.id+'s',softOf(im));
  im.src=covers[x.id+'t']
}
/* ---- Showcase engine ----
   A transform-driven coverflow. Position is one float (pos, in cards); every card is placed from it each frame,
   so dragging, flicking, clicking and autoplay all share one spring. A fixed pool of cards is recycled around
   the centre, so the strip loops forever and always reaches both screen edges. Images are cached as blob URLs. */
const scMod=(a,n) => ((a%n)+n)%n,scU=new Map();

function scUrl(key) {
  const d=covers[key];
  if(!/^data:image\//.test(d||'')) return '';
  const c=scU.get(key);
  if(c&&c.d===d) return c.u;
  let u=d;
  try {
    const i=d.indexOf(',');
    if(i>0&&/;base64$/.test(d.slice(0,i))) {
      let a;
      if(Uint8Array.fromBase64)a=Uint8Array.fromBase64(d.slice(i+1));
      else{
        const bin=atob(d.slice(i+1));a=new Uint8Array(bin.length);
        for(let q=0;q<bin.length;q++)a[q]=bin.charCodeAt(q)
      }
      u=URL.createObjectURL(new Blob([a],{ type: d.slice(5,d.indexOf(';')) }))
    }
  } catch(e) {
    u=d
  }
  if(c&&c.u.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(c.u),4000);
  scU.set(key,{ d,u });
  return u
}

const scKey=j => { const x=SC.items[j]; return covers[x.id+'m']? x.id+'m':x.id+'t' };
/* ---- Showcase palette + generated backgrounds ---- */

const scLs=(k,v) => {
  try {
    if(v===undefined) return localStorage.getItem('shelf.'+k);
    localStorage.setItem('shelf.'+k,v)
  } catch(e) {
    if(v!==undefined) saveFailed('a showcase setting',e);
    return null
  }
};

const scJ=(k,d) => {
  try {
    return JSON.parse(scLs(k))||d
  } catch(e) {
    return d
  }
};
