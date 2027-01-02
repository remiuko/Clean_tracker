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
