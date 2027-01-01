// Self-contained functions. The lab sends their editable source to a drawing worker.
export const examples = [
  {name:'Silk current', type:'Effect', draw:function draw({ctx, w, h, t, accent, pointer}) {
  ctx.fillStyle = '#090e1b'
  ctx.fillRect(0, 0, w, h)
  const glow = ctx.createRadialGradient(w*.65,h*.52,0,w*.65,h*.52,w*.65)
  glow.addColorStop(0, accent+'32')
  glow.addColorStop(1, accent+'00')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)
  const ink = ctx.createLinearGradient(0, 0, w, h*.25)
  ;['#465bbc',accent,'#bcf7ff',accent,'#feabb7'].forEach((color,i) => ink.addColorStop(i/4,color))
  ctx.strokeStyle = ink
  for (let i=0; i<100; i++) {
    const d = i/100
    ctx.globalAlpha = .13 + .46*d*d
    ctx.lineWidth = i%12 ? .75 : 1.5
    ctx.beginPath()
    for (let x=0; x<=w+4; x+=4) {
      const u=x/w
      const wave=Math.sin(7*u + 2.6*d + .5*t)
      const fold=Math.cos(4*u - 4*d - .35*t)
      const pull=Math.exp(-30*(u-pointer.x)**2)*(pointer.y-.5)
      ctx.lineTo(x, h*(.47 + .21*wave + .13*fold + .12*d + .6*pull))
    }
    ctx.stroke()
  }
}},
  {name:'Score prism', type:'Chart', draw:function draw({ctx, w, h, t, accent, titles, pointer}) {
  ctx.fillStyle='#101221'
  ctx.fillRect(0,0,w,h)
  if(titles.length>1&&titles[0].metric){
    const colors=[accent,'#64dcc5','#ffc184','#f29ec4']
    const mode=titles[0].metric
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font='12px system-ui'
    if(mode==='ratings'){
      const radius=Math.min(w*.33,h*.29),cx=w/2,cy=h*.43
      const position=(i,value)=>[cx+radius*value*Math.sin(i*Math.PI/2),cy-radius*value*Math.cos(i*Math.PI/2)]
      function trace(values,color){
        ctx.strokeStyle=color
        ctx.beginPath()
        values.forEach((v,i)=>ctx.lineTo(...position(i,v/10)))
        ctx.closePath()
        ctx.stroke()
      }
      for(let n=2;n<=10;n+=2)trace([n,n,n,n],'#ffffff27')
      ctx.fillStyle='#dce1fc'
      ;['Story','Art','World','Cast'].forEach((label,i)=>ctx.fillText(label,...position(i,1.22)))
      titles.forEach((book,j)=>{
        ctx.lineWidth=2
        ctx.fillStyle=colors[j]
        if(book.scores.every(Number.isFinite)){
          trace(book.scores,colors[j])
          ctx.fillStyle=colors[j]+'16'
          ctx.fill()
        }
        ctx.fillStyle=colors[j]
        book.scores.forEach((v,i)=>{
          if(v==null)return
          ctx.beginPath()
          ctx.arc(...position(i,v/10),3,0,Math.PI*2)
          ctx.fill()
        })
        ctx.fillText(book.title,w*(j+.5)/titles.length,h-22,w/titles.length-10)
      })
    }else{
      const rank=mode==='rank'
      const step=h/(titles.length+1)
      titles.forEach((book,i)=>{
        const y=step*(i+1),limit=rank?book.rankedCount:book.total||book.latest
        const value=rank?book.rank:book.read
        const ratio=limit>0&&value!=null?Math.max(0,Math.min(1,rank?(limit-value+1)/limit:value/limit)):0
        ctx.fillStyle='#30364d'
        ctx.fillRect(22,y,w-44,7)
        ctx.fillStyle=colors[i]
        ctx.fillRect(22,y,(w-44)*ratio,7)
        ctx.textAlign='left'
        ctx.fillText(book.title,22,y-14,w*.5)
        ctx.textAlign='right'
        ctx.fillText(value==null?'—':(rank?'#':'Ch. ')+value+(limit?' / '+limit:''),w-22,y-14,w*.32)
      })
    }
    return
  }
  const item=titles[Math.min(titles.length-1,Math.floor(pointer.x*titles.length))]
  ctx.translate(w/2,h/2)
  const r=Math.min(w*.33,h*.31)
  const point=(i,n)=>[r*n*Math.sin(i*Math.PI/2),-r*n*Math.cos(i*Math.PI/2)]
  function diamond(values, color) {
    ctx.beginPath()
    values.forEach((value,i)=>ctx.lineTo(...point(i,value)))
    ctx.closePath()
    ctx.strokeStyle=color
    ctx.stroke()
  }
  ctx.font='13px system-ui'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  if(item.metric==='reading'||item.metric==='rank'){
    const rank=item.metric==='rank'
    const limit=rank?item.rankedCount:item.total||item.latest
    const value=rank?item.rank:item.read
    const available=value!=null&&limit>0
    const ratio=available?Math.min(1,rank?(limit-value+1)/limit:value/limit):0
    const radius=Math.min(w*.34,h*.37)
    ctx.lineCap='round'
    for(let i=0;i<90;i++){
      const angle=Math.PI*(.78+1.44*i/89)
      const end=radius+(i%10===0?6:0)
      ctx.lineWidth=Math.max(1.5,radius*.022)
      ctx.strokeStyle=i<ratio*90?accent:'#30364d'
      ctx.globalAlpha=i<ratio*90 ? .82+.18*Math.sin(t*2-i*.11) : 1
      ctx.beginPath()
      ctx.moveTo((radius-14)*Math.cos(angle),(radius-14)*Math.sin(angle))
      ctx.lineTo(end*Math.cos(angle),end*Math.sin(angle))
      ctx.stroke()
    }
    ctx.globalAlpha=1
    ctx.fillStyle='#eef3ff'
    ctx.font='bold 25px system-ui'
    ctx.fillText(value==null?'—':(rank?'#':'Ch. ')+value,0,-12,radius*1.45)
    const caption=rank?(limit==null?'Clash locked':value==null?'Unranked':'of '+limit+' ranked'):
      (limit?'of '+limit+(item.total?' chapters':' released'):'Total unknown')
    ctx.font='13px system-ui'
    ctx.fillStyle=accent
    ctx.fillText(caption,0,17,radius*1.5)
    ctx.fillStyle='#eef3ff'
    ctx.fillText(item.title,0,radius*.82,w-30)
    return
  }
  for(let j=1;j<=5;j++) diamond(Array(4).fill(j/5),'#ffffff32')
  const complete=item.scores.every(Number.isFinite)
  if(!complete)item.scores.forEach((v,i)=>{
    if(v==null)return
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(...point(i,v/10))
    ctx.strokeStyle=accent
    ctx.lineWidth=3
    ctx.stroke()
  })
  if(complete)for(let j=0;j<24;j++) {
    diamond(item.scores.map((v,i)=>(v/10)*(1-j/33+.018*Math.min(1,j)*Math.sin(j/6+t+i))),accent+'88')
  }
  ctx.fillStyle='#eef3ff'
  ;['Story','Art','World','Cast'].forEach((label,i)=>ctx.fillText(label,...point(i,1.23)))
  ctx.fillStyle='#101221e8'
  const width=Math.min(r*1.6,Math.max(84,ctx.measureText(item.title).width*1.4+18))
  ctx.fillRect(-width/2,-12,width,item.average!=null||!complete?44:24)
  ctx.fillStyle='#eef3ff'
  ctx.font='bold 16px system-ui'
  ctx.fillText(item.title,0,0,r*1.45)
  if(item.average!=null||!complete){
    ctx.fillStyle=accent
    ctx.font='12px system-ui'
    ctx.fillText(complete?item.average.toFixed(2)+' / 10':'Incomplete ratings',0,20,r*1.55)
  }
}},
  {name:'Cover rail', type:'Layout', draw:function draw({ctx, w, h, t, accent, pointer, titles}) {
  ctx.fillStyle='#0b1120'
  ctx.fillRect(0,0,w,h)
  const step=Math.min(w/(titles.length+.28),h*.47)
  const center=(titles.length-1)/2
  const focus=Math.min(titles.length-1,Math.floor(pointer.x*titles.length))
  titles.forEach((book,i)=>{
    ctx.save()
    const active=i===focus
    ctx.translate(w/2+(i-center)*step,h/2+(active?-18:8))
    ctx.rotate((i-center)*.046)
    const a=step*.43, b=step*.7
    const g=ctx.createLinearGradient(-a,-b,a,b)
    g.addColorStop(0,[accent,'#cb6a60','#368e96','#7964be'][i])
    g.addColorStop(1,'#111525')
    ctx.fillStyle=g
    ctx.fillRect(-a,-b,a*2,b*2)
    ctx.strokeStyle='#ffffff44'
    for(let k=1;k<=14;k++){
      ctx.beginPath()
      ctx.ellipse(0,-b*.25,k*a/16,b*.4,t*.2+k*.16,0,2*Math.PI)
      ctx.stroke()
    }
    if(book.cover){
      ctx.drawImage(book.cover,-a,-b,a*2,b*2)
      const shade=ctx.createLinearGradient(0,b*.25,0,b)
      shade.addColorStop(0,'#00000000')
      shade.addColorStop(1,'#06091bf5')
      ctx.fillStyle=shade
      ctx.fillRect(-a,b*.25,2*a,b*.75)
    }
    ctx.fillStyle='white'
    ctx.textAlign='center'
    ctx.font='bold '+Math.max(10,step*.096)+'px system-ui'
    ctx.fillText(book.title,0,b*.78,a*1.8)
    ctx.restore()
  })
  ctx.fillStyle=accent
  ctx.font='14px system-ui'
  ctx.textAlign='center'
  ctx.fillText(titles[focus].title+'   /   Ch. '+titles[focus].read,w/2,h*.96,w-24)
}}
]
