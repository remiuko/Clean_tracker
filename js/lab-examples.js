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
  for(let j=1;j<=5;j++) diamond(Array(4).fill(j/5),'#ffffff32')
  for(let j=0;j<24;j++) {
    diamond(item.scores.map((v,i)=>(v/10)*(1-j/33)+.055*Math.sin(j/6+t+i)),accent+'88')
  }
  ctx.fillStyle='#eef3ff'
  ;['Story','Art','World','Cast'].forEach((label,i)=>ctx.fillText(label,...point(i,1.23)))
  ctx.font='bold 16px system-ui'
  ctx.fillText(item.title,0,0)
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
