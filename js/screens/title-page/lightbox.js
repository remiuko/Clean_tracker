/* Full-screen covers of one title. */
let lbm=null,lbn=0,arm=false;

function lightbox(i) {
  lbm=list[i];
  lbn=0;
  draw_lb();
  $('#lb').showModal();
  go(0)
}

function draw_lb() {
  const k=imgs(lbm);
  arm=false;
  $('#lb').innerHTML=`<div class="ctl"><span id="cnt"></span><button data-a="close">Close</button></div><div class="track">${k.map((x,n) => `<img data-cover="${esc(x)}" data-eager alt="Image ${n+1}">`).join('')}</div><div class="ctl"><button data-a="prev">‹ Prev</button><button data-a="next">Next ›</button><button data-a="cover">Make cover</button><button data-a="del">Remove</button><button data-a="add">Add images</button></div>`;

  const t=$('#lb .track');
  t.onscroll=() => {
    const n=Math.round(t.scrollLeft/(t.clientWidth||1));
    if(n!==lbn) {
      lbn=n;
      arm=false;
      count()
    }
  }
}

const count=() => {
  $('#cnt').textContent=(lbn+1)+' / '+imgs(lbm).length
};

function go(n) {
  const len=imgs(lbm).length,t=$('#lb .track');
  lbn=Math.max(0,Math.min(len-1,n));
  t.scrollLeft=lbn*t.clientWidth;
  count()
}

function setImgs(k) {
  if(!ready) return;
  lbm.cover=k[0]||'';
  lbm.gallery=k.slice(1).join(',');
  lbm.updated=Date.now();
  save()
}

$('#lb').onclick=e => {
  const a=e.target.dataset.a;
  if(!a) return;
  const k=imgs(lbm);

  if(a==='close') $('#lb').close(); else if(a==='prev') go(lbn-1); else if(a==='next') go(lbn+1);
  else if(a==='add') {
    $('#lb').close();
    open_(list.indexOf(lbm));
    $('#pic').click()
  }
  else if(a==='cover') {
    setImgs([k[lbn],...k.filter((x,n) => n!==lbn)]);
    draw_lb();
    go(0)
  }
  else if(!arm) {
    arm=true;
    e.target.textContent='Tap again to remove'
  }
  else {
    const n=lbn;
    setImgs(k.filter((x,j) => j!==n));
    if(k.length===1) $('#lb').close(); else {
      draw_lb();
      go(n)
    }
  }
};

$('#lb').onkeydown=e => {
  if(e.key==='ArrowLeft') go(lbn-1);
  if(e.key==='ArrowRight') go(lbn+1)
};
