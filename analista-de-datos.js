/* Fondo orbital de caracteres — misma estética que el portafolio (página de proyecto) */

const canvas = document.getElementById('bgChars');
const ctx = canvas.getContext('2d', { alpha: true });

let w, h, dpr;
let particles = [];
let cx, cy;
let lastFrame = 0;
let rafId = 0;
let isPaused = false;
let frameCount = 0;

const COLORS = [
  "rgba(255,255,255,0.62)",
  "rgba(225,225,225,0.38)",
  "rgba(175,175,175,0.28)",
  "rgba(140,140,140,0.22)"
];

const CHARS = [];
(function buildCharset(){
  const base = "01";
  const sym = "·—+×/\\|<>:";
  for(let i=0;i<64;i++){
    const r = Math.random();
    if(r < 0.58) CHARS.push(base[Math.floor(Math.random()*base.length)]);
    else if(r < 0.88) CHARS.push(sym[Math.floor(Math.random()*sym.length)]);
    else CHARS.push("·");
  }
})();

function getDpr(){
  const base = window.devicePixelRatio || 1;
  const area = window.innerWidth * window.innerHeight;
  if(area > 2073600) return Math.min(base, 1.0);
  if(area > 1200000) return Math.min(base, 1.15);
  if(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return Math.min(base, 1.15);
  return Math.min(base, 1.35);
}

function getCount(){
  const area = window.innerWidth * window.innerHeight;
  return Math.max(88, Math.min(128, Math.round(area / 14500)));
}

function createParticles(){
  const count = getCount();
  particles = [];
  cx = w * 0.50;
  cy = h * 0.96;
  const maxR = Math.hypot(w, h) * 0.78;

  for(let i=0;i<count;i++){
    const tier = Math.random();
    let r;
    if(tier < 0.35) r = 160 + Math.random()*220;
    else if(tier < 0.70) r = 380 + Math.random()*220;
    else r = 600 + Math.random()*(maxR-600);

    const jx = (Math.random()-0.5)*42;
    const jy = (Math.random()-0.5)*22;
    const size = 11 + Math.random()*4.5;
    const rounded = Math.round(size);
    particles.push({
      r,
      angle: Math.random()*Math.PI*2,
      speed: ( (0.18 + Math.random()*0.32) * (r < 350 ? 1.25 : r > 600 ? 0.58 : 0.92) ) * 0.0045 * (Math.random() < 0.5 ? 1 : -1),
      char: CHARS[Math.floor(Math.random()*CHARS.length)],
      size,
      _font: `${rounded}px "Roboto Mono", ui-monospace, monospace`,
      color: COLORS[Math.floor(Math.random()*COLORS.length)],
      alpha: 0.22 + Math.random()*0.38,
      ellipse: 0.52 + Math.random()*0.22,
      ox: jx,
      oy: jy,
      changePhase: Math.random()*Math.PI*2
    });
  }
  particles.sort((a,b)=> a._font.localeCompare(b._font));
}

function resize(){
  dpr = getDpr();
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0,0,w,h);
  createParticles();
}

resize();
window.addEventListener('resize', ()=>{
  clearTimeout(window.__rT);
  window.__rT = setTimeout(resize, 160);
});

document.addEventListener('visibilitychange', ()=>{
  isPaused = document.hidden;
  if(!isPaused && !rafId) rafId = requestAnimationFrame(draw);
});

try{
  const io = new IntersectionObserver((entries)=>{
    for(const e of entries) if(e.target===canvas) {
      const nowHidden = !e.isIntersecting;
      if(nowHidden !== isPaused){ isPaused = nowHidden; if(!isPaused && !rafId) rafId = requestAnimationFrame(draw); }
    }
  }, {threshold:0});
  io.observe(canvas);
}catch{}

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(now){
  rafId = 0;
  if(isPaused) return;
  if(now - lastFrame < 33){
    rafId = requestAnimationFrame(draw);
    return;
  }
  lastFrame = now;
  frameCount++;

  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0,0,w,h);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const t = now * 0.0004;

  let curFont = "";
  let curShadow = -1;
  let curFill = "";
  let curAlpha = -1;
  ctx.shadowColor = 'rgba(255,255,255,0.45)';

  for(let i=0;i<particles.length;i++){
    const p = particles[i];
    p.angle += p.speed;

    const breath = Math.sin(t * 0.6 + p.changePhase) * 1.1;
    const r = p.r + breath;

    const x = cx + p.ox + Math.cos(p.angle) * r;
    const y = cy + p.oy + Math.sin(p.angle) * r * p.ellipse;

    if(x < -28 || x > w+28 || y < -28 || y > h+28) continue;
    let a = p.alpha;
    if(y > h - 70){
      a *= Math.max(0, 1 - (y - (h-70))/80);
      if(a < 0.04) continue;
    }

    if( (frameCount + i * 37) % 91 === 0 ){
      p.char = CHARS[(frameCount + i) % CHARS.length];
    }

    const isBright = (frameCount * 7 + i * 13) % 97 === 0;

    const font = p._font;
    if(font !== curFont){
      ctx.font = font;
      curFont = font;
    }

    const wantShadow = isBright ? 7 : 0;
    if(wantShadow !== curShadow){
      ctx.shadowBlur = wantShadow;
      curShadow = wantShadow;
    }

    const wantAlpha = isBright ? Math.min(1, a * 1.45) : a;
    if(wantAlpha !== curAlpha){
      ctx.globalAlpha = wantAlpha;
      curAlpha = wantAlpha;
    }

    const wantFill = isBright ? 'rgba(255,255,255,0.82)' : p.color;
    if(wantFill !== curFill){
      ctx.fillStyle = wantFill;
      curFill = wantFill;
    }

    ctx.fillText(p.char, x, y);
  }
  if(curAlpha !== 1) ctx.globalAlpha = 1;
  if(curShadow !== 0) ctx.shadowBlur = 0;

  if((frameCount & 1) === 0){
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 520, 520*0.58, 0, Math.PI, Math.PI*2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, 780, 780*0.58, 0, Math.PI, Math.PI*2);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.stroke();
  }

  rafId = requestAnimationFrame(draw);
}

if(!prefersReduced){
  rafId = requestAnimationFrame(draw);
} else {
  ctx.fillStyle='#000'; ctx.fillRect(0,0,w,h);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(const p of particles){
    const x = cx + Math.cos(p.angle) * p.r;
    const y = cy + Math.sin(p.angle) * p.r * p.ellipse;
    if(x<0||x>w||y<0||y>h) continue;
    ctx.font = p._font;
    ctx.globalAlpha = p.alpha * 0.72;
    ctx.fillStyle = p.color;
    ctx.fillText(p.char, x, y);
  }
  ctx.globalAlpha=1;
}

// Parallax sutil del orb con mouse
const orb = document.querySelector('.orb');
let mx=0, my=0, raf=null;
if(orb && !prefersReduced && window.matchMedia('(hover: hover)').matches){
  window.addEventListener('mousemove', (e)=>{
    mx = (e.clientX / w - 0.5) * 14;
    my = (e.clientY / h - 0.5) * 8;
    if(!raf){
      raf = requestAnimationFrame(()=>{
        orb.style.transform = `translateX(-50%) translate(${mx}px, ${my*0.35}px)`;
        raf=null;
      });
    }
  }, {passive:true});
}
