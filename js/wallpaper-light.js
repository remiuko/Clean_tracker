/* Shared by the canvas effects, Rain and the landscape worker. Draw only
   the footprint of each light. The transparent edge keeps the source hue. */
function wallpaperLight(ctx,x,y,rx,ry,colour,strength,blend='screen'){
  if(!(strength>0 && rx>0 && ry>0))return;
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(rx,ry);
  ctx.globalCompositeOperation=blend;
  ctx.globalAlpha=Math.min(1,strength);
  const light=ctx.createRadialGradient(0,0,0,0,0,1);
  const rgb=colour.map(Math.round).join(',');
  for(const [radius,a] of [[0,1],[.17,.78],[.42,.32],[.7,.075],[1,0]]){
    light.addColorStop(radius,'rgba('+rgb+','+a+')');
  }
  ctx.fillStyle=light;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}
// Pick up the actual trail colour so the reflected light follows both
// painted presets and custom palettes. Keep light off the island itself.
function islandLight(ctx){
  const {width:w,height:h}=ctx.canvas;
  const tint=Array.from(ctx.getImageData(Math.round(.431*w),Math.round(.223*h),1,1).data).slice(0,3);
  const light=tint.map(c=>c*.85+38);
  wallpaperLight(ctx,.639*w,.518*h,.112*w,.116*h,light,.23);
  wallpaperLight(ctx,.733*w,.348*h,.182*w,.24*h,light,.095);
  wallpaperLight(ctx,.773*w,.777*h,.21*w,.044*h,light,.15);
  wallpaperLight(ctx,.762*w,.872*h,.16*w,.12*h,light,.12);
  for(let i=0;i<22;i++){
    const t=i/22;
    const u=.757+.041*Math.sin(i*8.1);
    wallpaperLight(ctx,u*w,(.787+t*.192)*h,(.042+.03*Math.sin(i*4.3))*w,
      (.0015+.003*t)*h,light,.21*(1-.65*t));
  }
}
