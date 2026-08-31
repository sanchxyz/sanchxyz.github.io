/* MousePark — orbital circular char field (aeroespacial) + view routing — eficiente */

const canvas = document.getElementById('bgChars');
const ctx = canvas.getContext('2d', { alpha: true });

let w, h, dpr;
let particles = [];
let cx, cy;
let lastFrame = 0;
let rafId = 0;
let isPaused = false;

// Paleta escala de grises — premium, sin tinte azul
const COLORS = [
  "rgba(255,255,255,0.62)",
  "rgba(225,225,225,0.38)",
  "rgba(175,175,175,0.28)",
  "rgba(140,140,140,0.22)"
];

// Charset minimal premium — evita cliché matriz
const CHARS = [];
(function buildCharset(){
  const base = "01";
  const sym = "·—+×/\\|<>:"; // técnico, no katakana
  // 60% binario, 30% símbolo, 10% punto orbital
  for(let i=0;i<64;i++){
    const r = Math.random();
    if(r < 0.58) CHARS.push(base[Math.floor(Math.random()*base.length)]);
    else if(r < 0.88) CHARS.push(sym[Math.floor(Math.random()*sym.length)]);
    else CHARS.push("·");
  }
})();

function getCount(){
  const area = window.innerWidth * window.innerHeight;
  // 90-150 según pantalla, muy ligero
  return Math.max(88, Math.min(142, Math.round(area / 13500)));
}

function createParticles(){
  const count = getCount();
  particles = [];
  cx = w * 0.50;
  cy = h * 0.96; // centro orbital bajo el horizonte (sensación aeroespacial / órbita terrestre)
  const maxR = Math.hypot(w, h) * 0.78;

  for(let i=0;i<count;i++){
    // distribución por anillos: 35% anillo interior, 35% medio, 30% exterior para profundidad
    const tier = Math.random();
    let r;
    if(tier < 0.35) r = 160 + Math.random()*220;
    else if(tier < 0.70) r = 380 + Math.random()*220;
    else r = 600 + Math.random()*(maxR-600);

    // añade jitter de centro para no ser círculo perfecto clínica
    const jx = (Math.random()-0.5)*42;
    const jy = (Math.random()-0.5)*22;

    particles.push({
      r,
      angle: Math.random()*Math.PI*2,
      // velocidad orbital: interior más rápido (ley Kepler sutil), exterior más lento
      speed: ( (0.18 + Math.random()*0.32) * (r < 350 ? 1.25 : r > 600 ? 0.58 : 0.92) ) * 0.0045 * (Math.random() < 0.5 ? 1 : -1),
      char: CHARS[Math.floor(Math.random()*CHARS.length)],
      size: 11 + Math.random()*4.5, // 11-15.5 — pequeño para elegancia
      color: COLORS[Math.floor(Math.random()*COLORS.length)],
      alpha: 0.22 + Math.random()*0.38,
      ellipse: 0.52 + Math.random()*0.22, // achatado perspectiva horizonte
      ox: jx,
      oy: jy,
      // para cambio ocasional de char sin crear nuevo objeto
      changePhase: Math.random()*Math.PI*2
    });
  }
}

function resize(){
  dpr = Math.min(window.devicePixelRatio || 1, 1.45); // cap para rendimiento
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
  window.__rT = setTimeout(resize, 140);
});

// pausa si pestaña oculta — eficiencia
document.addEventListener('visibilitychange', ()=>{
  isPaused = document.hidden;
  if(!isPaused && !rafId) rafId = requestAnimationFrame(draw);
});

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(now){
  rafId = 0;
  if(isPaused) { rafId = requestAnimationFrame(draw); return; }
  // throttle a ~30-33fps para eficiencia sin perder fluidez orbital
  if(now - lastFrame < 33){
    rafId = requestAnimationFrame(draw);
    return;
  }
  lastFrame = now;

  // estela orbital muy sutil — crea trazos circulares largos tipo larga exposición satelital
  // sin fill completo opaco: mantiene rastros circulares elegantes
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(0,0,w,h);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const t = now * 0.0004;

  for(let i=0;i<particles.length;i++){
    const p = particles[i];
    p.angle += p.speed; // movimiento circular

    // leve respiración orbital (radio oscila 0.7px) — muy barato
    const breath = Math.sin(t * 0.6 + p.changePhase) * 1.1;
    const r = p.r + breath;

    const x = cx + p.ox + Math.cos(p.angle) * r;
    const y = cy + p.oy + Math.sin(p.angle) * r * p.ellipse;

    // culling: fuera de viewport no se dibuja (ahorra fillText)
    if(x < -28 || x > w+28 || y < -28 || y > h+28) continue;
    // invisibilidad bajo horizonte profundo (y > h - 18) se atenúa
    let a = p.alpha;
    if(y > h - 70){
      a *= Math.max(0, 1 - (y - (h-70))/80);
      if(a < 0.04) continue;
    }

    // cambio ocasional de carácter (1.2% por frame) — vida sin costo
    if(Math.random() < 0.012) p.char = CHARS[Math.floor(Math.random()*CHARS.length)];

    ctx.font = `${p.size}px "JetBrains Mono", ui-monospace, monospace`;
    // brillo ocasional muy escaso — evita shadowBlur masivo
    const isBright = Math.random() > 0.985;
    if(isBright){
      ctx.shadowColor = 'rgba(255,255,255,0.45)';
      ctx.shadowBlur = 7;
      ctx.globalAlpha = Math.min(1, a * 1.45);
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
    } else {
      ctx.shadowBlur = 0;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
    }
    ctx.fillText(p.char, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  // anillo guía muy sutil (horizonte) — opcional, 1 trazado por frame barato
  // solo para reforzar aeroespacial sin ser invasivo
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  // arco principal
  ctx.ellipse(cx, cy, 520, 520*0.58, 0, Math.PI, Math.PI*2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, 780, 780*0.58, 0, Math.PI, Math.PI*2);
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.stroke();

  rafId = requestAnimationFrame(draw);
}

if(!prefersReduced){
  rafId = requestAnimationFrame(draw);
} else {
  // estático elegante sin animación
  ctx.fillStyle='#000'; ctx.fillRect(0,0,w,h);
  ctx.textAlign='center'; ctx.textBaseline='middle';
  for(const p of particles){
    const x = cx + Math.cos(p.angle) * p.r;
    const y = cy + Math.sin(p.angle) * p.r * p.ellipse;
    if(x<0||x>w||y<0||y>h) continue;
    ctx.font = `${p.size}px "JetBrains Mono", monospace`;
    ctx.globalAlpha = p.alpha * 0.72;
    ctx.fillStyle = p.color;
    ctx.fillText(p.char, x, y);
  }
  ctx.globalAlpha=1;
}

// — View routing sin scroll —
const views = [...document.querySelectorAll('.view')];
const navBtns = [...document.querySelectorAll('[data-nav]')];
const indicator = document.querySelector('.pill-nav__indicator');
const pillNav = document.querySelector('.pill-nav');

let current = 'home';

function updateIndicator(){
  const activeBtn = pillNav.querySelector('.pill-nav__btn.is-active');
  if(!activeBtn || !indicator) return;
  const navRect = pillNav.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  const left = btnRect.left - navRect.left;
  indicator.style.width = btnRect.width + 'px';
  indicator.style.transform = `translateX(${left}px)`;
}

function setView(name, {push=true}={}){
  if(!views.some(v=>v.dataset.view===name)) return;
  if(name===current) return;

  const prev = document.querySelector(`.view[data-view="${current}"]`);
  const next = document.querySelector(`.view[data-view="${name}"]`);

  if(prev){ prev.classList.remove('is-active'); prev.classList.add('is-exiting');
    setTimeout(()=> prev.classList.remove('is-exiting'), 520);
  }
  if(next){
    requestAnimationFrame(()=>{
      setTimeout(()=> next.classList.add('is-active'), 40);
    });
  }

  document.querySelectorAll('.pill-nav__btn').forEach(b=>{
    b.classList.toggle('is-active', b.dataset.nav===name);
  });
  updateIndicator();
  current = name;
  if(push){
    history.pushState({view:name}, '', `#${name}`);
  }
  next?.setAttribute('tabindex','-1');
  next?.focus({preventScroll:true});
}

navBtns.forEach(btn=>{
  btn.addEventListener('click', (e)=>{
    e.preventDefault();
    const target = btn.dataset.nav;
    setView(target);
  });
});

(function init(){
  const hash = location.hash.replace('#','');
  if(hash && views.some(v=>v.dataset.view===hash)){
    current = hash;
    views.forEach(v=> v.classList.toggle('is-active', v.dataset.view===hash));
    document.querySelectorAll('.pill-nav__btn').forEach(b=> b.classList.toggle('is-active', b.dataset.nav===hash));
  }
  requestAnimationFrame(()=> requestAnimationFrame(updateIndicator));
  window.addEventListener('resize', updateIndicator);
  window.addEventListener('popstate', (e)=>{
    const v = e.state?.view || location.hash.replace('#','') || 'home';
    setView(v, {push:false});
  });
})();

// — Copy email —
const EMAIL = 'sanchezwj8@gmail.com';
function wireCopy(btnId, feedbackId){
  const btn = document.getElementById(btnId);
  const fb = feedbackId ? document.getElementById(feedbackId) : null;
  if(!btn) return;
  btn.addEventListener('click', async ()=>{
    try{
      await navigator.clipboard.writeText(EMAIL);
      const original = fb ? fb.textContent : btn.textContent;
      if(fb) fb.textContent = '¡copiado ✓';
      else btn.textContent = '¡copiado ✓';
      btn.style.borderColor = 'rgba(255,255,255,0.35)';
      setTimeout(()=>{
        if(fb) fb.textContent = EMAIL;
        else btn.textContent = original;
        btn.style.borderColor = '';
      }, 1600);
    }catch{
      const ta = document.createElement('textarea');
      ta.value = EMAIL; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
    }
  });
}
wireCopy('copyEmailBtn','copyFeedback');
wireCopy('copyEmailBtn2', null);

// — Parallax sutil del orb con mouse —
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

window.addEventListener('keydown', (e)=>{
  const map = {'1':'home','2':'work','3':'stack','4':'contact'};
  if(map[e.key]) setView(map[e.key]);
});
