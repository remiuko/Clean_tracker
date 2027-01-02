/* Showcase colour calculations. Pure functions only: no DOM, storage or app state.
   Loaded before 06-showcase.js. */
const scHex=(r,g,b) => '#'+[r,g,b].map(v => Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');

const scRgb2hsl=(r,g,b) => {
  r/=255;
  g/=255;
  b/=255;
  const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;
  let h=0,s=0;
  if(d) {
    s=d/(1-Math.abs(2*l-1));
    h=M===r? (g-b)/d+(g<b? 6:0):M===g? (b-r)/d+2:(r-g)/d+4;
    h*=60
  }
  return [h,s,l]
};

const scHsl2hex=(h,s,l) => {
  h=((h%360)+360)%360;
  s=Math.max(0,Math.min(1,s));
  l=Math.max(0,Math.min(1,l));
  const a=s*Math.min(l,1-l),f=n => {
    const k=(n+h/30)%12;
    return l-a*Math.max(-1,Math.min(k-3,9-k,1))
  };
  return scHex(f(0)*255,f(8)*255,f(4)*255)
};

const scHex2hsl=h => scRgb2hsl(parseInt(h.substr(1,2),16),parseInt(h.substr(3,2),16),parseInt(h.substr(5,2),16));

const scLuma=(r,g,b) => (.2126*r+.7152*g+.0722*b)/255;

const scRel=h => {
  const c=[1,3,5].map(i => parseInt(h.substr(i,2),16)/255).map(v => v<=.03928? v/12.92:((v+.055)/1.055)**2.4);
  return .2126*c[0]+.7152*c[1]+.0722*c[2]
};

const scText=h => scRel(h)>.4? '#1a1c22':'#ffffff';

const scMix=(a,b,t) => scHex(...[1,3,5].map(i => parseInt(a.substr(i,2),16)*(1-t)+parseInt(b.substr(i,2),16)*t));

const scCl=(v,a,b) => Math.max(a,Math.min(b,v));

function scDerive(h,s,l) {
  const o={ primary: scHsl2hex(h,s,l),secondary: scHsl2hex(h+20,s,l+.1),accent: scHsl2hex(h,Math.min(1,s+.25),.58),highlight: scHsl2hex(h+10,.6,.8) };
  return o
}

const scGrey=l => ({ primary: scHsl2hex(0,0,l),secondary: scHsl2hex(0,0,l+.12),accent: scHsl2hex(0,0,.66),highlight: scHsl2hex(0,0,.84) });
/* pure: RGBA pixel array -> {primary,secondary,accent,highlight} */

function scFromPixels(d) {

  const B=new Map();
  let tot=0,n=0,ar=0,ag=0,ab=0;

  for(let i=0;i<d.length;i+=4) {
    if(d[i+3]<125) continue;
    const r=d[i],g=d[i+1],b=d[i+2];
    n++;
    ar+=r;
    ag+=g;
    ab+=b;

    const L=scLuma(r,g,b);
    if(L<.18||L>.92) continue;
    tot++;

    const [h,s,l]=scRgb2hsl(r,g,b),k=(Math.max(r,g,b)-Math.min(r,g,b))<16? 'n'+Math.floor(l*5):Math.floor(h/20)+'-'+Math.min(2,s*3|0)+'-'+Math.min(2,l*3|0);

    let o=B.get(k);
    if(!o) B.set(k,o={ n: 0,r: 0,g: 0,b: 0,c: 0 });
    o.n++;
    o.c+=Math.max(r,g,b)-Math.min(r,g,b);
    o.r+=r;
    o.g+=g;
    o.b+=b
  }

  if(!n) return null;

  if(tot<n*.03) {
    const [h,s,l]=scRgb2hsl(ar/n,ag/n,ab/n);
    return (Math.max(ar,ag,ab)-Math.min(ar,ag,ab))/n/255<.06? scGrey(scCl(l,.24,.5)):scDerive(h,s,scCl(l,.32,.5))
  }

  const A=[...B.values()].map(o => {
    const r=o.r/o.n,g=o.g/o.n,b=o.b/o.n,[h,s,l]=scRgb2hsl(r,g,b),f=o.n/tot;
    return { r,g,b,h,s,l,f,c: o.c/o.n/255,sc: f*(.35+s*1.65) }
  }).sort((a,b) => b.sc-a.sc);

  const D=(a,b) => Math.hypot(a.r-b.r,a.g-b.g,a.b-b.b),P=A[0],S=A.find(a => a!==P&&D(a,P)>60);

  if(A.reduce((t,x) => t+x.c*x.f,0)<.06) return scGrey(scCl(P.l,.24,.5));

  const vib=a => a.s*(1-Math.abs(a.l-.55)*1.3)*(.55+Math.min(a.f*10,.45)),pool=A.filter(a => a.f>=.004),byV=pool.slice().sort((a,b) => vib(b)-vib(a));

  const Ac=byV.find(a => D(a,P)>45&&(!S||D(a,S)>45))||byV.find(a => D(a,P)>45)||byV[0]||P;

  const Hl=pool.filter(a => a.s>.2).sort((a,b) => (b.l*.65+b.s*.35)-(a.l*.65+a.s*.35))[0]||Ac;

  const o={    
primary: scHsl2hex(P.h,P.s,scCl(P.l,.26,.6)),
    secondary: S? scHsl2hex(S.h,S.s,scCl(S.l,.28,.62)):scHsl2hex(P.h+30,P.s,scCl(P.l+.1,.3,.62)),
    accent: scHsl2hex(Ac.h,Math.max(Ac.s,.55),scCl(Ac.l,.45,.66)),
    highlight: scHsl2hex(Hl.h,Math.max(Hl.s,.55),Math.max(Hl.l,.72))  
};

  {
    const hx=h => [1,3,5].map(i => parseInt(h.substr(i,2),16)),u=hx(o.highlight),v=hx(o.accent);
    if(Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])<60) o.highlight=scHsl2hex(Hl.h+35,.65,.8)
  }

  return o
}

// Focal roles use the higher-contrast black or white label.
const scInk=h=>(scRel(h)+.05)**2>1.05*.05?'#000000':'#ffffff';
function scTokens(p) {
  const [h,s]=scHex2hsl(p.primary),base=p.base||scHsl2hex(h,Math.min(s,.55),.12);
  return { '--color-primary': p.primary,'--color-secondary': p.secondary,'--color-accent': p.accent,'--color-highlight': p.highlight,'--bg-base': base,'--text-primary': p.base?p.highlight:scText(scMix(base,p.primary,.35)),'--text-on-accent': p.base?scInk(p.accent):scText(p.accent) }
}
