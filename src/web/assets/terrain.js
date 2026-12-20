// A static wireframe landscape. Render in CSS pixels and redraw only on resize.
export function terrain(canvas) {
  const ctx = canvas.getContext('2d')
  function draw() {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const scale=Math.min(2,devicePixelRatio||1)
    canvas.width=Math.round(w*scale)
    canvas.height=Math.round(h*scale)
    ctx.scale(scale,scale)
    const hue=Number(getComputedStyle(canvas).getPropertyValue('--hue'))
    const ink=(alpha,l=63)=>`hsla(${hue},93%,${l}%,${alpha})`
    const cx=w*.77, cy=h*.35
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,h*1.5)
    glow.addColorStop(0,ink(.23,45));glow.addColorStop(1,ink(0))
    ctx.fillStyle=glow;ctx.fillRect(0,0,w,h)
    ctx.lineWidth=.7
    for(let i=1;i<=5;i++) {
      ctx.beginPath();ctx.arc(cx,cy,h*.23*i,0,Math.PI*2)
      ctx.strokeStyle=ink(.16);ctx.stroke()
    }
    for(let x=cx%36;x<w;x+=36)for(let y=cy%36;y<h;y+=36) {
      ctx.fillStyle=ink(.26);ctx.fillRect(x,y,1.3,1.3)
    }
    const hill=(x,c,s)=>Math.exp(-Math.pow((x-c)/s,2))
    function height(u,v) {
      return h*(.6+.58*v - .25*hill(u,.49-.2*v,.105)
        - .55*hill(u,.77+.19*v,.095+.04*v)
        - .22*hill(u,1.06-.22*v,.08) + .062*Math.sin(21*u+6*v)+.035*Math.cos(35*u-4*v))
    }
    // Fine luminous grid, alternating contour lines and sampled points.
    for(let row=0;row<=64;row++){
      const v=row/64
      ctx.beginPath()
      for(let x=0;x<=w+3;x+=2)ctx.lineTo(x,height(x/w,v))
      ctx.strokeStyle=ink(.23+.17*Math.cos(v*6),row%4?54:77)
      ctx.stroke()
      for(let x=0;x<w;x+=4){
        const y=height(x/w,v)
        ctx.fillStyle=ink(.28+.33*hill(v,.27,.15)+.28*hill(v,.75,.18),75)
        ctx.fillRect(x,y,1.15,1.15)
      }
    }
    for(const [u,v] of [[.77,.12],[.51,.3],[.61,.57],[.91,.51]]){
      const x=w*u,y=height(u,v)
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.strokeStyle=ink(.22);ctx.stroke()
      ctx.beginPath();ctx.arc(x,y,7,0,2*Math.PI);ctx.strokeStyle=ink(.73);ctx.stroke()
      ctx.shadowColor=ink(1);ctx.shadowBlur=10;ctx.fillStyle='#dcfff9'
      ctx.beginPath();ctx.arc(x,y,2.8,0,2*Math.PI);ctx.fill();ctx.shadowBlur=0
    }
  }
  new ResizeObserver(draw).observe(canvas)
}
