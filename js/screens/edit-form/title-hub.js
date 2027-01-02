/* Manhwa shelf - Notion-style edit pop-up and title page */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const dlg = $('#dlg'), form = $('#f'), page = $('#page');
  if (!dlg || !form) return;
  const esc_ = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let tt = 0;
  const toast = (msg, undoFn) => {
    let t = $('.nx-toast');
    if (!t) { t = document.createElement('div'); t.className = 'nx-toast'; t.setAttribute('role', 'status'); document.body.append(t) }
    t.textContent = '';
    const s = document.createElement('span');
    s.textContent = msg;
    t.append(s);
    if (typeof undoFn === 'function') {
      t.classList.add('has-undo');
      const u = document.createElement('button');
      u.type = 'button';
      u.className = 'nx-undo';
      u.textContent = 'Undo';
      u.onclick = () => { clearTimeout(tt); t.classList.remove('on', 'has-undo'); undoFn() };
      t.append(u);
    } else {
      t.classList.remove('has-undo');
    }
    t.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove('on', 'has-undo'), typeof undoFn === 'function' ? 4500 : 1500);
  };
  window.nxToast = toast;
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0 };

  // One editor for Add, the cover menu and the title page.
  const header=document.createElement('header');
  header.innerHTML=`<span class="ed-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4h13a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2zM4 18q0-2 2-2h13M9 4v7l2-2 2 2V4"/></svg></span>
    <strong id="ed-heading"></strong><button type="button" data-window-size aria-label="Maximise window" title="Maximise or restore"><svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M8.6 2H14v5.4zM7.4 14H2V8.6z"/></svg></button>
    <button type="button" class="ed-close" aria-label="Close"><svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg></button>`;
  dlg.prepend(header);
  dlg.setAttribute('aria-labelledby','ed-heading');
  const field=name=>form.elements.namedItem(name);
  const submit=()=>$('.bar [value=save]',form);
  const snapshot=()=>JSON.stringify([...new FormData(form)],(k,v)=>v instanceof File?v.name:v);
  let initial;
  function switchTab(tab){
    $$('[data-editor]',form).forEach(b=>b.setAttribute('aria-pressed',b.dataset.editor===tab));
    $$('[data-pane]',form).forEach(p=>p.hidden=p.dataset.pane!==tab);
  }
  function sizeTitle(){
    const t=field('title');
    if(!t||!dlg.open)return;
    t.style.height='auto';
    t.style.height=t.scrollHeight+4+'px';
  }
  window.sizeEditorTitle=sizeTitle;
  function journalRow(note){
    const row=document.createElement('div');
    row.className='ed-note';
    row.dataset.time=note.t||Date.now();
    row.innerHTML=`<div><label>Chapter<input type="number" min="0" step="any" data-ch value="${esc_(note.ch)}"></label>
      <small>${new Date(+row.dataset.time).toLocaleDateString()}</small>
      <button type="button" data-remove>Remove</button></div>
      <textarea rows="3" data-note aria-label="Journal note" placeholder="What happened here? What do you want to remember?">${esc_(note.text)}</textarea>`;
    return row
  }
  function update(){
    const notes=$$('.ed-note',form).map(row=>({
      text:$('[data-note]',row).value.trim(),ch:$('[data-ch]',row).value,t:+row.dataset.time
    })).filter(n=>n.text);
    field('journal').value=JSON.stringify(notes);
    $('#ed-count').textContent=notes.length||'';
    field('finishedOn').min=field('startedOn').value;
    $('#ed-state').textContent=snapshot()===initial?'':'Unsaved changes';
  }
  window.setupTitleEditor=(m,section)=>{
    const fresh=editing===null;
    dlg.classList.toggle('is-add',fresh);
    const opening=section==='journal'||section==='insights'?section:'details';
    $('.ed-close',header).title=fresh?'Cancel':'Save and close';
    $('#ed-heading').textContent=fresh?'Add title':'Title hub';
    const body=document.createElement('div');
    body.className='ed-scroll';
    body.innerHTML=`<div class="ed-grid"><div class="ed-art"></div>
      <div class="ed-main"><div class="ed-title"></div>
      <div class="ed-tabs" role="group" aria-label="Title settings">
        <button type="button" data-editor="details">Details</button>
        <button type="button" data-editor="journal">Journal <span id="ed-count"></span></button>
        ${fresh?'':'<button type="button" data-editor="insights">Insights</button>'}
      </div>
      <section data-pane="journal">
        <input type="hidden" name="journal">
        <div class="ed-note-tools">Chapter notes<button type="button" data-insert>+ Add note</button></div>
        <div class="ed-notes"></div>
      </section>
      <section data-pane="insights"></section>
      <section data-pane="details"><div class="ed-fields ed-meta"></div>
        <label class="ed-wide">Synopsis<textarea name="desc" rows="2" placeholder="Short description (optional)">${esc_(m.desc)}</textarea></label>
        <div class="ed-history"><h4>Reading history</h4>
        <div class="ed-fields ed-dates"><label>Started<input type="date" name="startedOn" value="${esc_(m.startedOn)}"></label>
        <label>Finished<input type="date" name="finishedOn" value="${esc_(m.finishedOn)}"></label></div></div>
      </section></div></div>`;
    const art=$('.ed-art',body),meta=$('.ed-meta',body),details=$('[data-pane=details]',body);
    if(!fresh){
      meta.innerHTML=`<label>Tracker<select name="kind">${TRK.options(m)}</select></label>`;
      const stamp=t=>new Date(+t).toLocaleDateString();
      const dates=document.createElement('small');
      dates.textContent=[m.added&&'Added '+stamp(m.added),m.updated&&'Updated '+stamp(m.updated)].filter(Boolean).join(' · ');
      details.append(dates)
    }
    meta.insertAdjacentHTML('beforeend',`<input type="hidden" name="mediaType" value="${esc_(m.mediaType)}">
      <label>Type<select name="typeOverride"><option value="">Auto · ${esc_(autoType(m))}</option>
      ${publicationTypes.map(t=>`<option ${t===m.typeOverride?'selected':''}>${t}</option>`).join('')}</select></label>`);
    const latest=field('latest'),label=document.createElement('label');
    latest.type='number';latest.min='0';latest.step='any';
    label.append('Latest chapter',latest);meta.append(label);
    const cover=$('.cvp',form),actions=document.createElement('div');
    cover.id='cover-options';
    cover.hidden=true;
    actions.className='cover-actions';
    actions.innerHTML=`<button type="button" aria-controls="cover-options" aria-expanded="false">
      <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>
      Cover settings</button>`;
    const toggle=actions.firstElementChild;
    toggle.onclick=()=>{
      cover.hidden=!cover.hidden;
      toggle.setAttribute('aria-expanded',String(!cover.hidden));
    };
    actions.prepend($('.addpic',form));
    art.append($('#frame'),actions,$('#picn'),cover);
    const old=field('title'),title=document.createElement('textarea');
    const manual=dlg.classList.contains('manual-add');
    title.name='title';title.rows=1;title.required=true;title.placeholder=manual?'Enter title':old.placeholder;
    title.value=m.title;title.setAttribute('aria-label','Title');
    old.replaceWith(title);
    if(manual){
      const back=document.createElement('button');
      back.type='button';back.id='manual-back';
      back.textContent='← Back to search';
      back.onclick=()=>{
        const typed=title.value.trim();
        dlg.returnValue='';dlg.close();
        $('#al_q').value=typed;
        $('#al_b').click();
      };
      $('.ed-title',body).append(back)
    }
    $('.ed-title',body).append($('.tsw',form));
    title.closest('.tsw').querySelector('.tsi')?.remove();
    for(const name of ['status','rel','read','total'])meta.append(field(name).closest('label'));
    const genre=field('genre'),genreLabel=document.createElement('label'),linkLabel=field('link').closest('label'),linksLabel=field('links').closest('label');
    genre.type='text';genre.placeholder='Action, Fantasy, Drama';genreLabel.className='ed-wide';genreLabel.append('Genres',genre);
    linkLabel.className=linksLabel.className='ed-wide';
    details.insertBefore(genreLabel,meta.nextSibling);
    if(fresh){
      const more=document.createElement('details');
      more.className='ed-more';
      more.innerHTML='<summary>More options <span>Link &amp; dates</span></summary><div class="ed-more-body"></div>';
      const moreBody=$('.ed-more-body',more);
      moreBody.append(linkLabel,linksLabel,$('.ed-dates',details));
      $('.ed-history',details)?.remove();
      details.append(more);
    }else{
      details.insertBefore(linkLabel,genreLabel.nextSibling);
    }
    linkLabel.after(linksLabel);
    meta.after($('#f_rn'));
    if(!fresh){
      meta.nextElementSibling.hidden=true;
      const read=meta.querySelector('[name=read]');
      read.type='hidden';
      read.closest('label').replaceWith(read)
    }
    const notes=$('.ed-notes',body);
    for(const note of m.journal||[])notes.append(journalRow(note));
    if(!m.journal?.length)notes.append(journalRow({ch:m.read,text:''}));
    const bar=$('.bar',form),ok=submit(),discard=$('[value=x]',bar);
    ok.textContent=fresh?'Add title':'Save changes';
    discard.textContent=fresh?'Cancel':'Discard';
    const state=document.createElement('span');state.id='ed-state';
    bar.append(state,ok,discard);
    // Keep hidden values used by cover framing and catalogue search.
    form.replaceChildren(...$$(':scope>input[type=hidden]',form),body,bar);
    if(!fresh&&opening==='insights')$('[data-pane=insights]',form).innerHTML=titleInsights(m);
    switchTab(opening);
    update();initial=snapshot();update();
  };
  let titleRaf=0;
  new ResizeObserver(()=>{if(!titleRaf)titleRaf=requestAnimationFrame(()=>{titleRaf=0;sizeTitle()})}).observe(dlg);
  form.addEventListener('invalid',e=>{
    const pane=e.target.closest('[data-pane]');
    if(pane)switchTab(pane.dataset.pane)
  },true);
  form.addEventListener('input',e=>{
    if(e.target.name==='title')sizeTitle();
    update()
  });
  form.addEventListener('change',e=>{
    if(e.target.name==='kind'){
      const m={kind:e.target.value,mediaType:field('mediaType').value,mal:field('mal')?.value};
      field('typeOverride').options[0].textContent='Auto · '+autoType(m)
    }
    update()
  });
  form.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    if(d.editor==='insights')$('[data-pane=insights]',form).innerHTML=titleInsights(list[editing]);
    if(d.editor)switchTab(d.editor);
    if('insert' in d){
      const row=journalRow({ch:field('read').value,text:''});
      $('.ed-notes',form).prepend(row);$('[data-note]',row).focus()
    }
    if('remove' in d)b.closest('.ed-note').remove();
    if(b.closest('#ts_res'))sizeTitle();
    update()
  });
  form.addEventListener('submit',e=>{
    if(e.submitter?.value==='x')return;
    update();
    if(submit().disabled||!field('title').value.trim()){
      e.preventDefault();field('title').focus()
    }
  });
  // Preserve save-on-close for edits, including Escape, with the same validation as Save.
  function closeEditor(){
    if(submit().disabled)return;
    if((snapshot()!==initial||pic?.length)&&editing!==null)form.requestSubmit(submit());
    else dlg.close('x')
  }
  $('.ed-close',header).onclick=closeEditor;
  dlg.addEventListener('cancel',e=>{e.preventDefault();closeEditor()});
  form.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
      e.preventDefault();if(!submit().disabled)form.requestSubmit(submit())
    }
  });

  /* ---------------- 2. Title page: click the name to rename, steppers on numbers ---------------- */
  const cur = routeIndex;
  const touch = (m, k) => { m.updated = Date.now(); if (k === 'read') m.readAt = m.updated };
  function enhancePage() {
    if (!page || page.hidden) return;
    const h2 = $('.hd h2', page);
    if (h2 && !h2.dataset.nxt) { h2.dataset.nxt = '1'; h2.title = 'Click to rename' }
  }
  if (page) new MutationObserver(() => {
    if (!$('.hd h2[data-nxt]', page)) enhancePage();
  }).observe(page, { childList: true, subtree: true });
  if (page) page.addEventListener('click', e => {
    const h2 = e.target.closest('.hd h2[data-nxt]'); if (!h2 || $('input', h2)) return;
    const m = list[cur()]; if (!m) return;
    const old = m.title, inp = document.createElement('input'); inp.className = 'nx-tin'; inp.value = old; inp.maxLength = 200;
    inp.setAttribute('aria-label', 'Title');
    h2.textContent = ''; h2.append(inp); inp.focus(); inp.select();
    let done = false;
    const end = ok => {
      if (done) return; done = true;
      const v = inp.value.trim();
      if (ok && v && v !== old) { m.title = v; touch(m); save(); toast('Renamed'); h2.textContent = m.title }
      else { h2.textContent = old }
    };
    inp.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); end(true) } else if (ev.key === 'Escape') { ev.stopPropagation(); end(false) } };
    inp.onblur = () => end(true);
  }, true);
  if (page) page.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.f) setTimeout(() => toast('Saved'), 60) }, false);
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if ((e.key === 'e' || e.key === 'E') && onTitlePage() && list[cur()]) { e.preventDefault(); open_(cur()) }
  });

  /* ---------------- 3. Main page: quick buttons and a right-click menu on every card ---------------- */
  const snap = m => ({ read: m.read, readAt: m.readAt, status: m.status, doneAt: m.doneAt, updated: m.updated });
  const restore = (m, prev) => { Object.assign(m, prev); save(); toast('Undone') };
  const act = {
    plus: (m, d) => { let n = Math.max(0, num(m.read) + d); if (d > 0 && num(m.total) > 0) n = Math.min(n, Math.max(num(m.total), num(m.read))); m.read = n; touch(m, 'read') },
    up: m => { const g = num(m.latest) || num(m.total); if (g) { m.read = g; touch(m, 'read') } },
    status: (m, s) => { m.status = s; m.doneAt = s === 'Completed' ? (m.read !== '' ? m.read : m.total) : ''; touch(m) }
  };
  window.nxBumpChapter = (i, d) => {
    const m = list[i]; if (!m) return;
    const prev = snap(m);
    act.plus(m, d);
    if (m.read === prev.read) return;
    save();
    toast('Ch. ' + m.read, () => restore(m, prev));
  };
  const menu = { el: null, close() { if (this.el) { this.el.remove(); this.el = null } } };
  function openMenu(i, x, y, preview=false) {
    const m = list[i]; if (!m) return; menu.close();
    const el = document.createElement('div'); el.className = 'nx-menu'; el.setAttribute('role', 'menu');
    const it = (ic, t, a, extra = '', cls = '') => `<button type="button" role="menuitem" data-a="${a}" class="${cls}"><i>${ic}</i>${t}${extra ? `<span>${extra}</span>` : ''}</button>`;
    el.innerHTML = it('↗', 'Open page', 'open') + it('✎', 'Title hub', 'edit', 'E') +
      (hasCover(m.cover) ? it('◫', 'Find similar covers', 'visual') : '') + '<hr>' +
      it('+', 'Add a chapter', 'p1', 'Ch. ' + (num(m.read) + 1)) + it('-', 'Remove a chapter', 'm1') +
      it('⏭️', 'Mark caught up', 'up') + '<hr><h6>Status</h6>' +
      TABS.map(s => it(s === m.status ? '●' : '○', esc_(s), 's:' + s)).join('') + '<hr>' +
      it('⧉', 'Duplicate', 'dup') + (readingLinks(m).length ? it('🔗', 'Open reading link', 'link') : '');
    if(preview){
      const header=document.createElement('div');
      header.className='cover-preview';
      const image=$('#list [data-open="'+i+'"] .cv img');
      if(image)header.append(image.cloneNode());
      const text=document.createElement('div'),name=document.createElement('strong'),info=document.createElement('small');
      name.textContent=m.title;
      info.textContent=m.status+' · Ch. '+prog(m);
      text.append(name,info);
      header.append(text);
      el.prepend(header)
    }
    document.body.append(el); menu.el = el;
    const r = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    el.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    revealMenu(el,x,y);
    el.onclick = ev => {
      const b = ev.target.closest('[data-a]'); if (!b) return;
      const a = b.dataset.a; menu.close();
      if (a === 'open') { location.hash = titleLink(m); return }
      if (a === 'visual') { import('../visual-search/visual-search.js?v=230').then(v=>v.findSimilar(m)).catch(()=>toast('Visual search unavailable')); return }
      if (a === 'edit') { open_(i); return }
      if (a === 'link') { const [url]=readingLinks(m); if(url)window.open(url.href, '_blank', 'noopener,noreferrer'); return }
      if (a === 'dup') { const c = clean({ ...JSON.parse(JSON.stringify(m)), id: '', title: m.title + ' (copy)', added: Date.now(), updated: Date.now() }); addTitle(c, i + 1); save(); toast('Duplicated'); return }
      const prev = snap(m);
      let label = 'Updated';
      if (a === 'p1') { act.plus(m, 1); label = 'Ch. ' + m.read }
      else if (a === 'm1') { act.plus(m, -1); label = 'Ch. ' + m.read }
      else if (a === 'up') { act.up(m); label = 'Caught up · Ch. ' + m.read }
      else if (a.startsWith('s:')) { act.status(m, a.slice(2)); label = 'Moved to ' + a.slice(2) }
      save(); toast(label, () => restore(m, prev));
    };
    (el.querySelector('button') || el).focus && el.querySelector('button').focus({preventScroll:true});
  }
  addEventListener('pointerdown', e => { if (menu.el && !menu.el.contains(e.target)) menu.close() }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') menu.close() }, true);
  addEventListener('scroll', e => { if(!menu.el?.contains(e.target))menu.close() }, true);
  addEventListener('hashchange',()=>menu.close());
  const list_ = $('#list');
  if (list_) {
    // Only the artwork owns a hold. Sortable owns long presses in My order.
    let hold,opened;
    function stopHold(){
      clearTimeout(hold?.timer);
      hold=null
    }
    function preview(card,x,y){
      const i=+card.dataset.open;
      if(!card.isConnected||selOn||sortOn()||!list[i])return;
      opened=card;
      openMenu(i,x,y,true);
      stopHold()
    }
    addEventListener('pointerdown',e=>{
      stopHold();
      opened=null;
      if(!e.isPrimary||e.pointerType!=='touch'||selOn||sortOn())return;
      const card=e.target.closest('#list article[data-open]');
      if(!card||!e.target.closest('.cv'))return;
      const {pointerId:id,clientX:x,clientY:y}=e;
      hold={id,x,y,timer:setTimeout(()=>preview(card,x,y),470)}
    },{capture:true,passive:true});
    addEventListener('pointermove',e=>{
      if(hold?.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9)stopHold()
    },{capture:true,passive:true});
    for(const name of ['pointerup','pointercancel','scroll','blur','hashchange']){
      addEventListener(name,stopHold,true)
    }
    // The release click can land on the newly placed menu near a screen edge.
    // A fresh pointerdown clears opened, so the next intentional tap works.
    addEventListener('click',e=>{
      if(opened&&e.detail&&(opened.contains(e.target)||menu.el?.contains(e.target))){
        e.preventDefault();
        e.stopImmediatePropagation();
        opened=null
      }
    },true);
    list_.addEventListener('contextmenu', e => {
      const c=e.target.closest('[data-open]');
      if(!c||selOn)return;
      if(sortOn()&&e.pointerType!=='mouse')return;
      e.preventDefault();
      if(e.pointerType==='mouse')return openMenu(+c.dataset.open,e.clientX,e.clientY,true);
      if(opened!==c)preview(c,e.clientX,e.clientY)
    });
    list_.addEventListener('click', e => {
      const b = e.target.closest('.nx-q button'); if (!b) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      const c = b.closest('[data-open]'), i = +c.dataset.open, m = list[i];
      if (b.dataset.k === 'more') { const r = b.getBoundingClientRect(); openMenu(i, r.left, r.bottom + 4); return }
      if (m) { const prev = snap(m); act.plus(m, 1); if (m.read !== prev.read) { save(); toast('Ch. ' + m.read, () => restore(m, prev)) } }
    }, true);

  }

  /* ---------------- 4. Command palette: Ctrl/⌘ + K ---------------- */
  let K = null, ki = 0, items = [];
  const actions = [
    ['+', 'Add a title', '#al_b'], ['◈', 'Palette & effects', '#sc_studio > summary'], ['✎', 'Customise workspace', '#nx_customize'], ['⚙', 'Settings', '#um_set'], ['☑', 'Select titles', '#sel_b'], ['⟳', 'Sync now', '#sync_b'],
    ['⌂', 'Go to Library', '[data-nav=lib]'], ['★', 'Go to Reviews', '[data-nav=reviews]'], ['▦', 'Go to Plug-ins', '[data-nav=plugins]'], ['☺', 'Go to Profile', '[data-nav=profile]']
  ];
  function paintK() {
    const q = $('input', K).value.trim().toLowerCase();
    const ts = list.map((m, i) => ({ m, i })).filter(x => {
      if (!q) return true;
      if (String(x.m.title || '').toLowerCase().includes(q)) return true;
      return Array.isArray(x.m.genre) ? x.m.genre.join(' ').toLowerCase().includes(q) : String(x.m.genre || '').toLowerCase().includes(q);
    }).slice(0, q ? 8 : 5);
    const as = actions.filter(a => (!q || a[1].toLowerCase().includes(q)) && $(a[2]));
    items = [...ts.map(x => ({ t: 'title', ...x })), ...as.map(a => ({ t: 'act', a }))];
    ki = Math.min(ki, Math.max(0, items.length - 1));
    const res = $('.res', K); let h = '', n = 0;
    if (ts.length) { h += '<h6>' + (q ? 'Titles' : 'Recent titles') + '</h6>'; ts.forEach(x => { h += `<button type="button" data-n="${n++}"><i>▤</i>${esc_(x.m.title)}<small>${esc_(x.m.status)} · Ch. ${esc_(x.m.read || 0)}</small></button>` }) }
    if (as.length) { h += '<h6>Actions</h6>'; as.forEach(a => { h += `<button type="button" data-n="${n++}"><i>${a[0]}</i>${a[1]}</button>` }) }
    res.innerHTML = h || '<p>Nothing matches.</p>';
    $$('button', res).forEach((b, j) => b.classList.toggle('sel', j === ki));
    const s = $('button.sel', res); s && s.scrollIntoView({ block: 'nearest' });
  }
  function runK(j) {
    const it = items[j]; if (!it) return; closeK();
    if (it.t === 'title') { location.hash = titleLink(it.m) } else { const el = $(it.a[2]); el && el.click() }
  }
  function openK() {
    if (document.querySelector('dialog[open]')) return;
    if (!K) {
      K = document.createElement('div'); K.id = 'nx_k'; K.hidden = true;
      K.innerHTML = '<div class="box" role="dialog" aria-label="Quick find"><input type="search" placeholder="Search titles, genres, or actions…" aria-label="Quick find" autocomplete="off"><div class="res"></div><div class="k-foot"><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></div></div>';
      document.body.append(K);
      K.addEventListener('pointerdown', e => { if (e.target === K) closeK() });
      $('input', K).addEventListener('input', () => { ki = 0; paintK() });
      $('input', K).addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); ki = Math.min(items.length - 1, ki + 1); paintK() }
        else if (e.key === 'ArrowUp') { e.preventDefault(); ki = Math.max(0, ki - 1); paintK() }
        else if (e.key === 'Enter') { e.preventDefault(); runK(ki) }
        else if (e.key === 'Escape') { e.preventDefault(); closeK() }
      });
      $('.res', K).addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) runK(+b.dataset.n) });
    }
    K.hidden = false; $('input', K).value = ''; ki = 0; paintK(); $('input', K).focus();
  }
  const closeK = () => { if (K) K.hidden = true };
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); K && !K.hidden ? closeK() : openK() }
  }, true);
  window.nxQuickFind = openK;
})();
