/* The Activity page: chapters per day over a year, and what was read, moved, added and reviewed each day.
   It only reads. record.js keeps the history, and data/reading-log.js the chapters per day. */
const two=n => String(n).padStart(2,'0');
const keyOf=d => `${d.getFullYear()}-${two(d.getMonth()+1)}-${two(d.getDate())}`;
const dateOf=key => new Date(key+'T12:00');

/** The days of the last `weeks` weeks up to `today`, Monday first. */
export function yearCells(today,weeks=53) {
  const end=dateOf(today),shift=(end.getDay()+6)%7+(weeks-1)*7,out=[];
  for(let back=shift;back>=0;back--) { const d=dateOf(today); d.setDate(d.getDate()-back); out.push(keyOf(d)) }
  return out
}

/** Entries by day, the newest day and entry first. */
export function byDay(log) {
  const days=new Map();
  for(const entry of [...log].sort((a,b) => b.t-a.t)) {
    const key=keyOf(new Date(entry.t));
    if(!days.has(key)) days.set(key,[]);
    days.get(key).push(entry)
  }
  return days
}

/** 0 to 4: how busy a day was, next to `busy` from busyDay(). */
export const heat=(n,busy) => n? Math.min(4,1+Math.floor(3*n/Math.max(busy,4))):0;
/** What counts as a busy day: one in ten is busier, so a single long day doesn't fade the rest. */
export const busyDay=counts => { const sorted=counts.filter(Boolean).sort((a,b) => a-b); return sorted[Math.floor(sorted.length*.9)]||0 };

export function describe({ k,a,b }) {
  if(k==='read') return b-a>1? `Read chapters ${a+1}–${b}`:`Read chapter ${b}`;
  if(k==='status') return b==='Completed'? 'Finished':`Moved from ${a} to ${b}`;
  if(k==='review') return b==null? 'Wrote a review':`Rated ${(+b).toFixed(2)}`;
  return 'Added to your library'
}

const longDate=key => dateOf(key).toLocaleDateString(undefined,{ weekday: 'long',day: 'numeric',month: 'long',year: key.slice(0,4)===keyOf(new Date()).slice(0,4)? undefined:'numeric' });
const many=(n,word) => `${n} ${word}${n===1? '':'s'}`;
const STEP=14;
let shown=STEP,picked='';
const wired=new WeakSet();

export function renderActivity(host,signal) {
  const today=keyOf(new Date()),log=sharedData.get('activity').read(),total=sharedData.get('reading').read().total;
  const days=byDay(log),cells=yearCells(today),busy=busyDay(cells.map(key => total[key]));
  const year=cells.reduce((sum,key) => sum+(total[key]||0),0),active=cells.filter(key => total[key]).length;
  const known=new Map(list.map(m => [m.id,m]));
  const row=entry => {
    const m=known.get(entry.m),inside=`<span class="ac-cover">${m&&hasCover(m.cover)? `<img data-cover="${esc(m.cover)}" alt="">`:''}</span>
      <span><b>${esc(m? m.title:entry.n)}</b><span>${describe(entry)}</span><small>${m? '':'No longer in your library · '}${esc(new Date(entry.t).toLocaleTimeString([],{ hour: '2-digit',minute: '2-digit' }))}</small></span>`;
    return `<li>${m? `<a href="${titleLink(m)}">${inside}</a>`:`<div>${inside}</div>`}</li>`
  };
  const section=key => {
    const entries=days.get(key)||[],n=total[key]||0;
    return `<section class="ac"><h3>${longDate(key)}${n? `<small>${many(n,'chapter')}</small>`:''}</h3>${entries.length? `<ul>${entries.map(row).join('')}</ul>`:`<p>${n? 'Which titles you read wasn’t recorded yet on this day.':'Nothing recorded on this day.'}</p>`}</section>`
  };
  const keys=picked? [picked]:[...days.keys()].slice(0,shown);
  const again=host.contains(document.activeElement)&&document.activeElement.closest('[data-more],[data-all]')? '[data-more],[data-all],h2':'';
  host.innerHTML=`<section class="ac"><h2 tabindex="-1">Activity</h2><p>${year? `${many(year,'chapter')} on ${many(active,'day')} in the last year. Tap a day to see it.`:'Chapters you read from now on appear here.'}</p>
    <div class="ac-year" role="img" aria-label="${many(year,'chapter')} on ${many(active,'day')} in the last year">${cells.map(key => `<i data-day="${key}" data-heat="${heat(total[key],busy)}"${key===picked? ' class="on"':''} title="${esc(longDate(key))}: ${many(total[key]||0,'chapter')}"></i>`).join('')}</div>
  </section>
  ${keys.map(section).join('')||'<section class="ac"><p>Titles you read, finish, add or review are listed here by day.</p></section>'}
  ${picked? '<button type="button" data-all>Show all days</button>':days.size>shown? '<button type="button" data-more>Show earlier days</button>':''}`;
  if(again) host.querySelector(again)?.focus({ preventScroll: true });

  if(wired.has(signal)) return;
  wired.add(signal);
  host.addEventListener('click',e => {
    const on=e.target.closest('[data-day],[data-more],[data-all]');
    if(!on) return;
    if(on.dataset.day) picked=picked===on.dataset.day? '':on.dataset.day;
    else if('more' in on.dataset) shown+=STEP;
    else picked='';
    renderActivity(host,signal)
  },{ signal })
}
