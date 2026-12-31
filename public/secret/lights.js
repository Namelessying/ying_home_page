// Drawing coordinates match the original 16:9 frame. No sampling or rewriting
// of the illustration is needed, so file:// works as well as the hosted page.
globalThis.RiverLights = function riverLights(canvas) {
  'use strict'
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  const { PI, sin, cos, round, min, max } = Math
  const colors = ['#ffdeae', '#b1d7f8', '#e1cef8', '#f5a9bd']
  const seen = new Set()
  let items = []
  const clamp = x => min(1,max(0,x))

  function dot(x,y,size,color,opacity) {
    ctx.fillStyle = color
    ctx.globalAlpha = clamp(opacity)
    ctx.fillRect(round(x),round(y),size,size)
  }
  function glow(x,y,radius,color,opacity) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius)
    gradient.addColorStop(0,color)
    gradient.addColorStop(.46,color+'46')
    gradient.addColorStop(1,color+'00')
    dot(x-radius,y-radius,radius*2,gradient,opacity)
  }
  function twinkle(x,y,amount,c) {
    dot(x,y,1,'#fff6df',amount)
    for (const s of [-1,1]) {
      dot(x+s,y,1,c,amount*.7)
      dot(x,y+s,1,c,amount*.72)
      dot(x,y+s*2,1,c,amount*.36)
    }
  }
  function add(item) {
    if (items.length >= 72) items.shift()
    items.push(item)
  }

  function launch(pos,start,n) {
    add({
      kind:'sky', x:pos.x, y:max(24,min(pos.y,228)), start,
      duration:2.1, heart:n%3===0, color:colors[(n-1)%colors.length], spin:n*2.36
    })
  }
  function ripples(pos,start) {
    add({kind:'water', ...pos, start, duration:1.6})
  }
  function trail(from,to,start) {
    add({kind:'line', from, to, start, duration:1.28})
  }
  function landmark(name,start) {
    // Tapping the three lights in any order earns a private little light show.
    items = items.filter(item => item.kind !== name)
    add({kind:name,start,duration:2.9})
    seen.add(name)
    if (seen.size === 3) {
      seen.clear()
      for (const [x,y,n,delay] of [[236,101,1,.16],[396,80,2,.39],[320,58,3,.73]]) {
        launch({x,y}, start+delay, n)
      }
    }
  }
  function sky(item,t) {
    const {x,y,heart,color:c,spin} = item
    if (t < .16) {
      const q = t/.16
      const stem = y + (260-y)*(1-q)**2
      for(let i=0;i<8;i++) dot(x,stem+i*1.5,1,c,1-i/8)
      glow(x,stem,6,c,.75)
      return
    }
    const v = (t-.16)/.84
    const r = (1-(1-v)**4)*(heart?43:38)
    const alpha = clamp((1-v)*1.52)
    glow(x,y,52,c,alpha*.27)
    for(let i=0;i<70;i++) {
      const a = 2*PI*i/70 + (heart?0:spin)
      const size = heart ? r : r*(.76+.24*cos(i*4.62))
      const dx = (heart ? sin(a)**3 : cos(a))*size
      const dy = (heart ? -(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16 : sin(a))*size
      const fall = v*v*37
      const sparkle = alpha*(.82+.18*sin(i*10+t*23))
      const tx = x+dx, ty = y+dy+fall
      for (let j=1;j<=4;j++) {
        dot(tx-dx*.038*j,ty-(dy+fall)*.038*j,1,c,sparkle*(1-j*.18))
      }
      if (i%10===0) twinkle(tx,ty,sparkle,c)
      else dot(tx,ty,1,'#fff3db',sparkle)
      if (i%7===0) glow(tx,ty,5,c,sparkle*.7)
    }
    // Broken reflections are only drawn in water between the iron bars.
    reflection(x,c,alpha*.8,v)
  }
  function reflection(x,c,alpha,t) {
    for (let i=0;i<26;i++) {
      const y = 268 + (i*13)%53
      if (y>=279 && y<=283) continue
      const u = round(x + 11*sin(i*3.1+t*4))
      for (let j=0;j<7;j++) {
        const col = (u+j+12)%74
        if (col<6 || col>69 || col%12<3) continue
        dot(u+j,y,1,c,alpha*(.18+.2*cos(i+t*2)))
      }
    }
  }
  function water({x,y},t) {
    for(let i=0;i<17;i++) {
      const u = x+sin(i*6.73)*(4+t*39)
      const v = y-5-(t-t*t*.4)*(57+sin(i)*34)
      const opacity = (1-t)*(.4+.5*sin(i*4+t*8)**2)
      glow(u,v,5,colors[0],opacity*.55)
      dot(u,v,1,'#ffebae',opacity)
    }
  }
  function line({from:a,to:b},t) {
    const steps=min(30,1+Math.floor(Math.hypot(b.x-a.x,b.y-a.y)/3))
    for (let i=0;i<steps;i++) {
      const u=i/steps
      const x = a.x+(b.x-a.x)*u
      const y = a.y+(b.y-a.y)*u-22*t*t
      dot(x+4*t*cos(x),y,1,colors[0],1-t)
    }
    glow(b.x,b.y-18*t*t,6,colors[0],.37*(1-t))
    dot(b.x,b.y-18*t*t,1,'#fff4bc',1-t)
  }
  function pearl(t) {
    const alpha = min(1,t*5,(1-t)*4)
    const c = colors[3]
    for(const [y,r] of [[115,12],[213,15]]) {
      glow(166,y,r*2.8,c,.57*alpha)
      for(let i=0;i<22;i++){
        const a=i*PI/11
        const k = alpha*(.67+.33*sin(i*1.2-t*19))
        const x=166+cos(a)*r, v=y+sin(a)*r
        dot(x,v,1,'#ffd6e0',k)
      }
    }
    const v=210-182*clamp(t*1.75)
    glow(166,v,13,'#ffc1ca',alpha)
    twinkle(166,v,alpha,c)
    reflection(166,c,alpha,t)
  }
  function spire(t) {
    const alpha=min(1,t*6,(1-t)*4)
    const c=colors[1]
    const head=167-130*clamp(t*1.9)
    for(let j=0;j<13;j++) {
      const y=head+j*3
      const x=453+3*sin(y*.05)
      for(let k=0;k<12;k++)dot(x+k,y,1,c,alpha*(1-j/13)*.64)
    }
    glow(457,head,25,c,.86*alpha)
    if(t>.42) {
      const s=(t-.42)/.58
      for(let i=0;i<54;i++){
        const u=457-(s*243-i)
        const v=40+sin(s*PI)*.5+(s*243-i)*.3
        if(u<457)dot(u,v,1,c,(1-i/54)*alpha)
      }
      twinkle(457-s*243,40+s*73,alpha,c)
    }
    reflection(457,c,alpha,t)
  }
  const heartRows=['01100110','11111111','11111111','01111110','00111100','00011000']
  function sign(t) {
    const alpha = min(1,t*7,(1-t)*6)
    const size = Math.round(2.5+.52*sin(5*PI*t))
    const x0=518-size*4, y0=211-size*3
    glow(518,210,46,colors[3],alpha*.53)
    dot(502,192,32,'#9f4569',.54*alpha)
    for(let j=0;j<6;j++)for(let i=0;i<8;i++){
      if(heartRows[j][i]==='1')dot(x0+i*size,y0+j*size,size,'#ffe7e2',alpha)
    }
    reflection(518,colors[3],alpha,t)
  }
  const draw = {
    sky, water, line,
    pearl:(_,t)=>pearl(t),
    spire:(_,t)=>spire(t),
    sign:(_,t)=>sign(t)
  }
  function paint(now,still=false) {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    items = items.filter(item=>now-item.start<item.duration)
    for (const item of items) {
      const t = still ? .49 : (now-item.start)/item.duration
      if (t>=0) draw[item.kind](item,t)
    }
    ctx.globalAlpha=1
    return items.length>0
  }
  function clear() {
    items.length=0
    ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  return {paint,clear,landmark,trail,ripples,launch}
}
