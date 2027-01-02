/* The chosen theme: its colours, light or dark, its artwork, and the picker. */
const APPEARANCE=(() => {
const {get,put}=PREFS;
const DEF='Main',mode_=()=>get('mode','dark')==='light'?'light':'dark';
const activeThemeName=()=>{const n=get('theme',DEF);return n==='Custom'||THEMES.get(n)?n:DEF};
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{const x=hx(a),y=hx(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*p).toString(16).padStart(2,'0')).join('')};
/** Returns [bg, surface, well, line, accent, text, text2, accent2] for the saved theme and mode. */
const build=(p,lt)=>[p[0],p[1],lt?mix(p[0],p[2],.05):mix(p[0],'#000000',.3),mix(p[1],p[2],lt?.16:.14),p[4],p[2],p[3],p[5]];
const pal=(n,m)=>{const p=(THEMES.get(n)||THEMES.get(DEF))[m];return p.length>6?p:build(p,m==='light')};
const customPalette=()=>{
  const values=get('custom','').split(',');
  return ['#0F131A','#161B24','#66e3f5'].map((d,i)=>/^#[0-9a-f]{6}$/i.test(values[i])?values[i]:d);
};
const theme=()=>{const n=activeThemeName();if(n==='Custom'){const c=customPalette();return[c[0],c[1],c[0],c[1],c[2]]}return pal(n,mode_())};
let themeBg=document.getElementById('theme_bg');if(!themeBg){themeBg=document.createElement('div');themeBg.id='theme_bg';themeBg.setAttribute('aria-hidden','true');document.body.prepend(themeBg)}
const boxedSettings=()=>!!THEMES.get(activeThemeName())?.groupedSettings;
/** How a theme's artwork is shown, or null if it has none. */
function artwork(theme){
  if(!theme?.art)return null;
  const key='art.'+theme.key,photo=THEMES.painting(theme);
  if(theme.pictures){
    const names=Object.keys(theme.pictures),saved=get(key,names[0]);
    const choice=saved==='off'||names.includes(saved)?saved:names[0],visible=choice!=='off';
    return {key,choice,photo,visible,picture:visible?choice:names[0],fit:get('artFit.'+theme.key,theme.art)==='fit'?'fit':'fill'};
  }
  const saved=get(key,'on'),choice=photo&&saved==='on'?theme.art:saved;
  return {key,choice,photo,visible:choice!=='off',fit:choice};
}
/** Puts the saved theme on the page, then fires shelf-theme. */
function apply(){const n0=activeThemeName(),look=THEMES.get(n0),t=theme(),n=parseInt(t[0].slice(1),16),light=((n>>16)*.3+((n>>8)&255)*.6+(n&255)*.1)>150;
document.documentElement.dataset.mode=light?'light':'dark';
const art=artwork(look);
document.documentElement.toggleAttribute('data-fit-art',art?.fit==='fit');
THEMES.apply(document.documentElement,look?.key||'custom',!!art?.visible,art?.picture);
const v={'--bg':t[0],'--surf':t[1],'--well':t[2],'--line':t[3],'--ln':t[3],'--acc':t[4],'--t1':t[5]||(light?'#14181f':'#F1F5F9'),'--tx':t[5]||(light?'#14181f':'#e6e9ec'),'--t2':t[6]||(light?'#475263':'#94A3B8'),'--t3':t[6]?mix(t[6],t[0],.25):(light?'#66707f':'#6b7681'),'--acc2':t[7]||t[4]};
let css=document.getElementById('um_theme');if(!css){css=document.createElement('style');css.id='um_theme';document.head.append(css)}
css.textContent=`:root,body,.sx,.th,.cm{${Object.entries(v).map(([k,x])=>k+':'+x+'!important').join(';')};color-scheme:${light?'light':'dark'}}body{background:${t[0]}!important;color:var(--t1)}${look?.clearBar?`#nav{color:var(--t1)}.main{background:transparent!important;color:${light?'var(--t1)':'#fff'}!important}`:`#nav{background:${t[0]}!important;color:var(--t1)}.main{background:var(--bg)!important;color:${light?'var(--t1)':'#fff'}!important}`}`;
dispatchEvent(new Event('shelf-theme'))}
const MOON='<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>',SUN='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
/** The choices for a theme's artwork: Plain or how to show it, and which painting if it has several. */
function artChoices(theme){
  const art=artwork(theme),sizes=[['fit','Fit'],['fill','Fill']];
  if(!art)return '';
  if(theme.pictures)return settingsChoice(art.key,art.choice,[['off','Plain'],...Object.entries(theme.pictures)])+
    (art.visible?settingsChoice('artFit.'+theme.key,art.fit,sizes):'');
  return settingsChoice(art.key,art.choice,[['off','Plain'],...(art.photo?sizes:[['on','Illustrated']])]);
}
/** Shows one of the current theme's paintings. */
function showPicture(name){put('art.'+THEMES.get(activeThemeName()).key,name);apply()}
/** The body of the theme screen. */
function picker(){
  const cur=activeThemeName(),mode=mode_(),match=get('match','off');
  const colours=customPalette();
  const themeForCustom=[colours[0],colours[1],null,null,colours[2]];
  const card=n=>{
    const look=THEMES.get(n),caption=look?.caption||'Pick colours';
    const selected=n===cur;
    const [bg,surface,,,accent]=n==='Custom'?themeForCustom:pal(n,mode);
    const art=artwork(look),preview=THEMES.preview(n,art?.visible,art?.picture);
    return `<button type="button" class="um-card ${selected?'on':''}" title="${n} · ${caption}" data-set="theme:${n}" ${preview} aria-pressed="${selected}">
      <i aria-hidden="true" class="sw" style="--base:${bg};--panel:${surface};--highlight:${accent}"></i>
      <span class="um-cn">${n}<small>${caption}</small></span></button>`;
  };
  const controls=cur==='Custom'
    ? '<div class="theme-colours">'+['Background','Panels','Accent'].map((label,i)=>
        `<label><input type="color" data-col="${i}" value="${colours[i]}">${label}</label>`
      ).join('')+'</div>'
    : match!=='on'?artChoices(THEMES.get(cur)):'';
  return `<div class="theme-picker">
    ${settingsChoice('mode',mode,[['dark',MOON+' Dark'],['light',SUN+' Light']])}
    ${settingsChoice('match',match,[['off','Theme colours'],['on','Match showcase']])}
    <div class="um-grid">${[...THEMES.names(),'Custom'].map(card).join('')}</div>
    ${controls}
  </div>`;
}
function reset(){put('custom','');put('theme',DEF);put('mode','dark')}
function setCustomColour(i,value){const c=customPalette();c[i]=value;put('custom',c.join(','))}
return {name:activeThemeName,mode:mode_,boxed:boxedSettings,apply,picker,showPicture,reset,setCustomColour}
})();
