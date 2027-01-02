/* Lists from other sites: an AniList username, or a MyAnimeList manga export. Nothing is saved until Apply. */
const LIST_STATUS={ CURRENT: 'Reading',REPEATING: 'Reading',COMPLETED: 'Completed',DROPPED: 'Dropped',PAUSED: 'Backlog',PLANNING: 'Backlog',
  Reading: 'Reading',Completed: 'Completed',Dropped: 'Dropped','On-Hold': 'Backlog','Plan to Read': 'Backlog' };

/** Reads a MyAnimeList manga export, packed (.xml.gz) or not. Throws if it isn't one. */
async function readMyAnimeList(file) {
  const packed=/\.gz$/i.test(file.name);
  const text=await (packed? new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))):file).text();
  const page=new DOMParser().parseFromString(text,'application/xml'),read=(entry,name) => entry.querySelector(name)?.textContent.trim()||'';
  const rows=[...page.querySelectorAll('myanimelist > manga')].map(entry => ({
    title: read(entry,'manga_title'),read: +read(entry,'my_read_chapters')||0,status: LIST_STATUS[read(entry,'my_status')]||'Backlog' })).filter(row => row.title);
  if(page.querySelector('parsererror')||!rows.length) throw Error('Not a MyAnimeList manga export');
  return rows
}

/** Reads the public manga list of an AniList user. */
async function readAniList(name) {
  const query='query($name:String){MediaListCollection(userName:$name,type:MANGA){lists{entries{status progress media{id status chapters format countryOfOrigin genres title{romaji english native}}}}}}';
  const answer=await fetch('https://graphql.anilist.co',{ method: 'POST',headers: { 'Content-Type': 'application/json',Accept: 'application/json' },body: JSON.stringify({ query,variables: { name } }) });
  if(answer.status===404||answer.status===403) throw Error('AniList has no public list for “'+name+'”. Check the name, and that the list isn’t private.');
  if(!answer.ok) throw Error('AniList replied '+answer.status+'. Try again in a minute.');
  const entries=new Map(),here=new Set(list.map(m => norm(m.title)));
  // Custom lists repeat titles.
  for(const part of (await answer.json()).data.MediaListCollection.lists) for(const entry of part.entries) entries.set(entry.media.id,entry);
  return [...entries.values()].map(({ status,progress,media }) => {
    const names=[media.title.english,media.title.romaji,media.title.native].filter(Boolean);
    return { title: names.find(n => here.has(norm(n)))||names[0]||'',al: media.id,read: progress||0,status: LIST_STATUS[status]||'Backlog',
      rel: { RELEASING: 'Ongoing',HIATUS: 'Hiatus',FINISHED: 'Completed',CANCELLED: 'Cancelled' }[media.status]||'',
      genre: (media.genres||[]).join(', '),mediaType: aniMediaType(media),total: media.status==='FINISHED'&&media.chapters||'' }
  })
}

$('#ial').onclick=async () => {
  if(!ready||imp) return;
  const name=prompt('Your AniList username')?.trim();
  if(!name) return;
  warn('');
  $('#note').textContent='Reading your AniList list…';
  try { offer(merge(await readAniList(name),'AniList'),'AniList') }
  catch(e) { $('#note').textContent=''; warn(e instanceof TypeError? 'Couldn’t reach AniList. Try again in a moment.':e.message) }
};
$('#iml').onclick=() => { if(!imp) $('#file').click() };
