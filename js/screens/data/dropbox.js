/* The connection to the person's own Dropbox: sign-in and file requests. Backup and sync both use it.
   APP_KEY names the person's Dropbox app. It isn't a secret. Without it both are hidden.
   The key's app needs "App folder" access and the files.metadata.read, files.content.read and files.content.write scopes. */
(() => {
const APP_KEY='ak5qxoj4m2tumce';
if(!APP_KEY) return;
// Names starting with shelf.cloud. are left out of every backup, so the sign-in never leaves this device.
const STATE='shelf.cloud.dropbox';
const read=() => { try { return JSON.parse(localStorage.getItem(STATE))||{} } catch(_) { return {} } };
const write=changes => localStorage.setItem(STATE,JSON.stringify({ ...read(),...changes }));
const connected=() => !!read().refresh;
const wait=ms => new Promise(done => setTimeout(done,ms));

/* ---- Talking to Dropbox ---- */
const problem=(message,code) => Object.assign(Error(message),{ code });
const urlSafe=bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const digest=text => crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
const fingerprint=async text => [...new Uint8Array(await digest(text))].map(b => b.toString(16).padStart(2,'0')).join('');

async function signIn(fields) {
  const answer=await fetch('https://api.dropbox.com/oauth2/token',{ method: 'POST',body: new URLSearchParams({ client_id: APP_KEY,...fields }) });
  if(answer.ok) return answer.json();
  if(answer.status===400||answer.status===401) throw problem('Dropbox didn’t accept the sign-in.','signin');
  throw problem('Dropbox answered '+answer.status+'.')
}
async function accessToken(renew) {
  const state=read();
  if(!renew&&state.access&&Date.now()<state.until) return state.access;
  if(!state.refresh) throw problem('Connect Dropbox first.','signin');
  try {
    const got=await signIn({ grant_type: 'refresh_token',refresh_token: state.refresh });
    write({ access: got.access_token,until: Date.now()+(got.expires_in-300)*1000 });
    return got.access_token
  } catch(e) {
    if(e.code==='signin') { write({ refresh: '',access: '' }); throw problem('Dropbox needs you to connect again. Your library is still on this device.','signin') }
    throw e
  }
}
/** One request. Renews the sign-in once, and waits when Dropbox is busy. */
async function call(name,arg,body) {
  const content=name==='upload'||name==='download';
  let renewed=false;
  for(let tries=0;;tries++) {
    const headers={ Authorization: 'Bearer '+await accessToken() };
    if(content) headers['Dropbox-API-Arg']=JSON.stringify(arg);
    if(name==='upload') headers['Content-Type']='application/octet-stream';
    if(!content) headers['Content-Type']='application/json';
    const answer=await fetch(`https://${content? 'content':'api'}.dropboxapi.com/2/files/${name}`,{ method: 'POST',headers,body: content? body:JSON.stringify(arg) });
    if(answer.ok) return name==='download'? answer.text():answer.json();
    if(answer.status===401&&!renewed) { renewed=true; await accessToken(true); continue }
    if((answer.status===429||answer.status>=500)&&tries<6) { await wait(Math.max(+answer.headers.get('Retry-After')*1000||0,250*2**tries)); continue }
    const reason=await answer.text();
    if(answer.status===409&&reason.includes('not_found')) throw problem('That file isn’t in Dropbox.','missing');
    if(answer.status===409&&reason.includes('conflict')) throw problem('Another device saved first.','conflict');
    throw problem(reason.includes('insufficient_space')? 'Your Dropbox is full.':'Dropbox answered '+answer.status+'.')
  }
}
async function files(folder) {
  const found=[];
  try {
    let page=await call('list_folder',{ path: folder });
    for(;;) {
      found.push(...page.entries.filter(f => f['.tag']==='file'));
      if(!page.has_more) return found;
      page=await call('list_folder/continue',{ cursor: page.cursor })
    }
  } catch(e) { if(e.code==='missing') return []; throw e }
}


/* ---- Signing in. Dropbox shows a code, which the person pastes here. ---- */
let verifier='';
async function begin() {
  verifier=urlSafe(crypto.getRandomValues(new Uint8Array(32)));
  return 'https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({ client_id: APP_KEY,response_type: 'code',token_access_type: 'offline',
    code_challenge_method: 'S256',code_challenge: urlSafe(await digest(verifier)) })
}
async function finish(code) {
  const got=await signIn({ grant_type: 'authorization_code',code,code_verifier: verifier });
  write({ refresh: got.refresh_token,access: got.access_token,until: Date.now()+(got.expires_in-300)*1000,sent: '',last: 0 });
  verifier=''
}
const disconnect=() => localStorage.removeItem(STATE);
window.DROPBOX={ connected,read,write,problem,call,files,fingerprint,begin,finish,disconnect };
})();
