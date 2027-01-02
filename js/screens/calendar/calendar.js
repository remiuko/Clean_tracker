/* Release calendar: the days new English chapters came out, for the titles being read.
   It only reads. The sync button fetches the days, see savedReleases() in library/catalogue-sync.js. */
const two=n => String(n).padStart(2,'0');
const keyOf=(y,m,d) => `${y}-${two(m+1)}-${two(d)}`;
const today=() => { const d=new Date(); return keyOf(d.getFullYear(),d.getMonth(),d.getDate()) };
const monthOf=key => key.slice(0,7);

/** The month `by` months after a 'YYYY-MM' month. */
export function shiftMonth(month,by) {
  const [y,m]=month.split('-').map(Number),at=y*12+m-1+by;
  return `${Math.floor(at/12)}-${two(at%12+1)}`
}

/** The days of a month's weeks, Monday first. Days outside the month are null. */
export function monthCells(month) {
  const [y,m]=month.split('-').map(Number);
  const before=(new Date(y,m-1,1).getDay()+6)%7,days=new Date(y,m,0).getDate();
  const cells=[...Array(before).fill(null),...Array.from({ length: days },(_,i) => keyOf(y,m-1,i+1))];
  while(cells.length%7) cells.push(null);
  return cells
}

/** Releases by day. `releases` is what savedReleases() gives. Titles still to catch up on come first. */
export function releaseDays(titles,releases) {
  const days=new Map();
  for(const m of titles) for(const [date,from,chapter] of releases[m.al]||[]) {
    if(!days.has(date)) days.set(date,[]);
    days.get(date).push({ m,from,chapter,done: (+m.read||0)>=chapter })
  }
  for(const day of days.values()) day.sort((a,b) => a.done-b.done||a.m.title.localeCompare(b.m.title));
  return days
}

const chapters=({ from,chapter },short) => from<chapter? `${short? '':'Chapters '}${from}–${chapter}`:`${short? '':'Chapter '}${chapter}`;
const longDate=(key,options) => new Date(key+'T12:00').toLocaleDateString(undefined,options);
const arrow=path => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

// Kept while the app is open, so returning from a title shows the same day.
let month='',picked='',wasSyncing=false;
const wired=new WeakSet();

export function renderCalendar(host,signal) {
  const now=today();
  const reading=list.filter(m => TRK.ok(m)&&m.status==='Reading'),linked=reading.filter(m => m.al);
  const releases=savedReleases(),days=releaseDays(linked,releases),dates=[...days.keys()].sort();
  const first=dates.length&&dates[0]<now? monthOf(dates[0]):monthOf(now);
  if(!month||month<first||month>monthOf(now)) month=monthOf(now);
  if(monthOf(picked)!==month) picked='';
  const day=picked||dates.filter(d => monthOf(d)===month&&d<=now).at(-1)||(month===monthOf(now)? now:month+'-01');

  const cell=key => {
    if(!key) return '<span class="rc-gap"></span>';
    const items=days.get(key)||[],left=items.filter(x => !x.done).length;
    const label=longDate(key,{ day: 'numeric',month: 'long' })+', '+(items.length? `${items.length} title${items.length>1? 's':''} with new chapters`:'no new chapters');
    return `<button type="button" class="rc-day${key===now? ' today':''}${items.length? ' has':''}" data-day="${key}" aria-pressed="${key===day}" aria-label="${label}"${key>now? ' disabled':''}>
      <span class="rc-num">${+key.slice(8)}</span>${items.length? `<span class="rc-count${left? '':' done'}">${items.length}</span>`:''}
      ${items.slice(0,items.length>3? 2:3).map(x => `<span class="rc-chip${x.done? ' done':''}"><b>${esc(x.m.title)}</b><i>${chapters(x,true)}</i></span>`).join('')}
      ${items.length>3? `<span class="rc-more">${items.length-2} more</span>`:''}</button>`
  };
  const row=x => {
    const read=+x.m.read||0;
    return `<li><a href="${titleLink(x.m)}"${x.done? ' class="done"':''}><span class="rc-cover">${hasCover(x.m.cover)? `<img data-cover="${esc(x.m.cover)}" alt="">`:''}</span>
      <span><b>${esc(x.m.title)}</b><span>${chapters(x)}</span><small>${x.done? 'Read':read? 'You’re on chapter '+read:'Not started'}</small></span></a></li>`
  };
  const chosen=days.get(day)||[],syncing=!!SYNC.al;
  const missing=reading.length-linked.length,unknown=linked.filter(m => !releases[m.al]).length;
  const count=(n,one,many) => `${n} title${n>1? many:one}`;
  const notes=[
    missing&&count(missing,' you’re reading has no AniList link, so it can’t appear here.','s you’re reading have no AniList link, so they can’t appear here.'),
    unknown&&dates.length&&count(unknown,' has no release dates: it may have ended, be a novel, or not be listed.','s have no release dates: they may have ended, be novels, or not be listed.')
  ].filter(Boolean);
  const empty=!reading.length? 'Titles you mark as Reading appear here when new chapters come out.'
    :!linked.length? 'Link your titles with Update from AniList to see when their chapters come out.'
    :'No release dates yet. Check for chapters to fill the calendar.';

  const focused=host.contains(document.activeElement)&&document.activeElement.closest('[data-day],[data-by],[data-check]');
  const again=focused&&(focused.dataset.day? `[data-day="${focused.dataset.day}"]`:focused.dataset.by? `[data-by="${focused.dataset.by}"]`:'[data-check]');
  host.innerHTML=`<section class="rc">
    <header class="rc-head"><div><h2>${longDate(month+'-01',{ month: 'long',year: 'numeric' })}</h2><small>New English chapters for titles you’re reading</small></div>
      <div class="rc-tools"><button type="button" data-check${syncing? ' disabled':''}>${syncing? 'Checking…':'Check for chapters'}</button>
      <button type="button" data-by="-1" aria-label="Previous month"${month<=first? ' disabled':''}>${arrow('M15 5l-7 7 7 7')}</button>
      <button type="button" data-by="1" aria-label="Next month"${month>=monthOf(now)? ' disabled':''}>${arrow('M9 5l7 7-7 7')}</button></div></header>
    ${dates.length? '':`<p class="rc-empty">${empty}</p>`}
    <div class="rc-week" aria-hidden="true">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<span>${d}</span>`).join('')}</div>
    <div class="rc-grid">${monthCells(month).map(cell).join('')}</div>
  </section>
  <section class="rc" aria-live="polite"><h3>${longDate(day,{ weekday: 'long',day: 'numeric',month: 'long' })}</h3>
    ${chosen.length? `<ul class="rc-list">${chosen.map(row).join('')}</ul>`:'<p>No new chapters on this day.</p>'}
  <p class="rc-foot">${notes.length? notes.join(' ')+' ':''}Release dates from <a href="https://www.mangaupdates.com" target="_blank" rel="noopener">MangaUpdates</a>, matched by <a href="https://mangabaka.org" target="_blank" rel="noopener">MangaBaka</a>.</p></section>`;
  if(again) host.querySelector(again)?.focus({ preventScroll: true });

  if(wired.has(signal)) return;
  wired.add(signal);
  wasSyncing=syncing;
  const redrawHere=() => renderCalendar(host,signal);
  host.addEventListener('click',e => {
    const b=e.target.closest('button');
    if(!b) return;
    if(b.dataset.day) picked=b.dataset.day;
    else if(b.dataset.by) month=shiftMonth(month,+b.dataset.by);
    else if('check' in b.dataset) { $('#sync_b').click(); return }
    else return;
    redrawHere()
  },{ signal });
  // Draw when a sync starts and when its dates have arrived.
  addEventListener('shelf-sync',() => {
    if(wasSyncing===!!SYNC.al) return;
    wasSyncing=!!SYNC.al;
    redrawHere()
  },{ signal })
}
