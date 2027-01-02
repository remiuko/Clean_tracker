/* Draws effects made with a WebGL fragment shader: one full-screen pass. A visual's `shader` has:
     fragment(g)  returns the shader source. g has ready-made pieces:
                    g.studio ... g.end   wrap a main() that only builds up `col`
                    g.common             the uniforms and noise helpers, for writing your own main()
                    g.finish             only fin(colour,position): dimming, soft highlights and dithering
     interval     shortest time between frames in ms (default 15; use 30 for slow, smooth scenes)
     rate         how fast its clock runs (default 1)
     texture      a picture in the visual's folder, as uTex. uTexReady turns 1 once it has loaded.
     palette(tokens,rgb)   its own five colours. By default primary, secondary, accent, highlight, background.
   For effects with more moving parts, such as Sky:
     uniforms     names of extra uniforms
     frame({now,seconds,model,set})   before each frame. Returns how fast the clock runs this frame (1 is normal).
     moved(advance,set)               after the clock has moved
     variant      { fragment(g,model), interval, failed() }: used while controls() returns a model
     live(on)     called when it starts or stops being drawn live */
const SHADER=(()=>{
  const VS='attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}';
  // Stable interleaved dithering below one 8-bit step. Apply after
  // dimming so dark gradients retain their tonal transitions.
  const finish=`
vec3 fin(vec3 c,vec2 fc){
 float d=fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715))))-.5;
 // Roll off intense highlights together to retain hue across bright folds.
 c=max(c,vec3(0.0));
 float peak=max(c.r,max(c.g,c.b));
 float excess=max(peak-.8,0.0);
 float shoulder=excess/(1.0+5.0*excess);
 c*=1.0-(excess-shoulder)/max(peak,.001);
 return clamp(c*(1.0-uDim)+d/255.0,0.0,1.0);
}`;
  const common=`precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uIntensity;uniform float uDim;
uniform vec3 uZenith;uniform vec3 uMid;uniform vec3 uCloudLit;uniform vec3 uSun;uniform vec3 uHorizon;
const mat2 RM=mat2(1.6,1.2,-1.2,1.6);
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h22(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*vn(p);p=RM*p;a*=0.5;}return s;}
${finish}
`;

  // `studio` opens main(). It works in height units, so shapes never stretch.
  // p is the centred position, t the time, k the second slider (0 to 2), col the colour to build up.
  const studio=common+`
float bell(float x){return exp(-x*x);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 tint(float f){return mix(uZenith,uMid,clamp(f,0.,1.));}
vec3 ground(){return .45*uHorizon+.08*uZenith;}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes;
 vec2 p=(uv-.5)*vec2(uRes.x/uRes.y,1.);
 float t=uTime*.21;
 float k=uIntensity;
 float px=1.4/uRes.y;
 vec3 col=ground();
`;
  const end=`
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;
  const glsl={finish,common,studio,end};
  const NAMES=['uRes','uTime','uIntensity','uDim','uZenith','uMid','uCloudLit','uSun','uHorizon','uTex','uTexReady'];
  let cv,gl,U,vsh,ok=null,gone=false,host=null,T=0,cs=null,tgt=null;
  let visual=null,model=null,settings=null,animate=false;
  const progs={},bad={};
  const cc=document.createElement('canvas').getContext('2d');
  const rgb=c=>{cc.fillStyle='#000';cc.fillStyle=c;const h=cc.fillStyle;return [1,3,5].map(i=>parseInt(h.substr(i,2),16)/255)};
  const roles=t=>['--color-primary','--color-secondary','--color-accent','--color-highlight','--bg-base'].map(key=>rgb(t[key]));
  const palette=t=>visual.shader.palette?.(t,rgb)||
    [t['--color-primary'],t['--color-secondary'],t['--color-accent'],scMix(t['--color-highlight'],'#ffffff',.45),t['--bg-base']].map(rgb);
  const set=(name,...values)=>{if(U[name])gl['uniform'+values.length+'f'](U[name],...values)};

  function init(){
    if(ok!==null)return ok;
    try{
      cv=document.createElement('canvas');cv.className='fxcv';cv.setAttribute('aria-hidden','true');
      gl=cv.getContext('webgl',{antialias:false,alpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
      if(!gl)throw 0;
      vsh=gl.createShader(gl.VERTEX_SHADER);gl.shaderSource(vsh,VS);gl.compileShader(vsh);if(!gl.getShaderParameter(vsh,gl.COMPILE_STATUS))throw 0;
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      cv.addEventListener('webglcontextlost',e=>{
        e.preventDefault();gone=true;
        const lost=visual;
        if(model){model=null;lost.shader.variant.failed()}
        texture=null;
        detach();
        lost?.shader.live?.(false)
      });
      ok=true
    }catch(_){ok=false}
    return ok
  }

  /* ---- the visual's picture, if it has one ---- */
  let texture=null;
  function loadTexture(){
    if(texture)return;
    const t=texture={visual,ready:false,tex:gl.createTexture()};
    gl.bindTexture(gl.TEXTURE_2D,t.tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([4,6,14,255]));
    const img=new Image();
    img.onload=()=>{
      if(gone||texture!==t)return;
      gl.bindTexture(gl.TEXTURE_2D,t.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      t.ready=true;
      loop.redraw()
    };
    img.src=visual.folder+visual.shader.texture
  }
  // Release the full-size picture as soon as another visual is chosen.
  function dropTexture(){
    if(!texture)return;
    if(!gone)gl.deleteTexture(texture.tex);
    texture=null
  }

  function fit(){
    if(!host||!cv)return;
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const scale=effectScale(visual.id,w,h)*effectLoop.scale;
    const cw=Math.max(2,Math.round(w*scale)),ch=Math.max(2,Math.round(h*scale));
    if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;gl.viewport(0,0,cw,ch)}
  }
  const moves=()=>animate&&(settings.s>0||!!model);
  function frame(now,gap){
    if(!host||!cs)return false;
    const spec=visual.shader,moving=moves(),elapsed=gap/1000,dt=Math.max(.001,Math.min(.1,elapsed));
    const pace=spec.frame?.({now,seconds:animate?Math.min(1,elapsed):0,model,set})??1;
    const advance=moving?dt*settings.s/50*(spec.rate||1)*pace:0;
    T+=advance;
    spec.moved?.(advance,set);
    let fading=false;const k=1-Math.exp(-dt*11);
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){const d=tgt[i][j]-cs[i][j];if(Math.abs(d)>.002){cs[i][j]+=d*k;fading=true}else cs[i][j]=tgt[i][j]}
    gl.uniform2f(U.uRes,cv.width,cv.height);gl.uniform1f(U.uTime,T+7.5);
    gl.uniform1f(U.uIntensity,settings.i/50);gl.uniform1f(U.uDim,settings.d/100*.75);
    ['uZenith','uMid','uCloudLit','uSun','uHorizon'].forEach((name,i)=>gl.uniform3fv(U[name],cs[i]));
    if(spec.texture){
      loadTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,texture.tex);
      gl.uniform1i(U.uTex,0);
      gl.uniform1f(U.uTexReady,texture.ready?1:0)
    }
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return moving||fading
  }
  const loop=effectLoop.create({
    draw:frame,
    resize:()=>{fit();loop.redraw()},
    moving:moves,
    // Leave more frame time for card transforms during gestures and spring motion.
    interval:busy=>busy?32:effectRate((model?visual.shader.variant:visual.shader).interval||15)
  });

  /* One program per visual, built the first time it is used. If it fails, the CSS fallback stays. */
  function program(m){
    const key=visual.name+(m?' variant':'');
    if(progs[key])return progs[key];
    if(bad[key])return null;
    try{
      const spec=visual.shader,f=gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(f,m?spec.variant.fragment(glsl,m):spec.fragment(glsl));gl.compileShader(f);
      if(!gl.getShaderParameter(f,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(f));
      const pr=gl.createProgram();gl.bindAttribLocation(pr,0,'aPos');gl.attachShader(pr,vsh);gl.attachShader(pr,f);gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error('link');
      const u={};for(const n of [...NAMES,...(spec.uniforms||[])])u[n]=gl.getUniformLocation(pr,n);
      return progs[key]={pr,u}
    }catch(e){bad[key]=String(e?.message||e);console.warn(visual.label+' could not be drawn: '+bad[key]);return null}
  }
  function detach(){
    loop.stop();
    if(host){host.removeAttribute('data-cycle');host.removeAttribute('data-live');cv.remove();cv.width=cv.height=1;host=null}
  }
  function stop(){model=null;dropTexture();detach()}
  /** Draws a visual live in h. Without WebGL or colours, the CSS fallback stays. */
  function sync(next,h,values,moving,tokens,nextModel){
    if(texture&&texture.visual!==next)dropTexture();
    visual=next;
    let p=null;
    model=null;
    if(nextModel&&tokens){
      p=!gone&&init()&&program(nextModel);
      if(p)model=nextModel;
      else visual.shader.variant.failed()
    }
    p||=tokens&&!gone&&init()&&program();
    if(!p){detach();visual.shader.live?.(false);return}
    if(!h)return detach();
    if(host!==h){detach();host=h;h.prepend(cv);h.setAttribute('data-live','1');loop.watch(h)}
    h.toggleAttribute('data-cycle',!!model);
    visual.shader.live?.(true);
    if(U!==p.u){gl.useProgram(p.pr);U=p.u}
    tgt=palette(tokens);if(!cs)cs=tgt.map(a=>a.slice());
    settings=values;animate=moving;
    fit();loop.redraw()
  }
  return {sync,stop,roles,glsl,
    /** The model being drawn, or null while the normal version is showing. */
    get model(){return model}}
})();
