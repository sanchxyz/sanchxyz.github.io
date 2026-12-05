/* Orbital circular char field (aeroespacial) + view routing — OPTIMIZADO ligero — reversible */

const canvas = document.getElementById('bgChars');
const ctx = canvas.getContext('2d', { alpha: true });

let w, h, dpr;
let particles = [];
let cx, cy;
let lastFrame = 0;
let rafId = 0;
let isPaused = false;
let frameCount = 0;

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

function getDpr(){
  const base = window.devicePixelRatio || 1;
  const area = window.innerWidth * window.innerHeight;
  // Pantallas grandes (>2Mpx) o CPUs débiles: cap más agresivo para evitar 7Mpx canvas
  if(area > 2073600) return Math.min(base, 1.0); // >=1080p
  if(area > 1200000) return Math.min(base, 1.15);
  if(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return Math.min(base, 1.15);
  return Math.min(base, 1.35); // antes 1.45
}

function getCount(){
  const area = window.innerWidth * window.innerHeight;
  // Optimizado: divisor 14500 (antes 13500) + cap 128 en 4K para ahorrar fillText
  // 88-128 en lugar de 88-142
  return Math.max(88, Math.min(128, Math.round(area / 14500)));
}

function createParticles(){
  const count = getCount();
  particles = [];
  cx = w * 0.50;
  cy = h * 0.96; // centro orbital bajo el horizonte
  const maxR = Math.hypot(w, h) * 0.78;

  for(let i=0;i<count;i++){
    const tier = Math.random();
    let r;
    if(tier < 0.35) r = 160 + Math.random()*220;
    else if(tier < 0.70) r = 380 + Math.random()*220;
    else r = 600 + Math.random()*(maxR-600);

    const jx = (Math.random()-0.5)*42;
    const jy = (Math.random()-0.5)*22;
    const size = 11 + Math.random()*4.5; // 11-15.5
    const rounded = Math.round(size);
    particles.push({
      r,
      angle: Math.random()*Math.PI*2,
      speed: ( (0.18 + Math.random()*0.32) * (r < 350 ? 1.25 : r > 600 ? 0.58 : 0.92) ) * 0.0045 * (Math.random() < 0.5 ? 1 : -1),
      char: CHARS[Math.floor(Math.random()*CHARS.length)],
      size,
      _font: `${rounded}px "Roboto Mono", ui-monospace, monospace`, // precomputado — evita string template por frame
      color: COLORS[Math.floor(Math.random()*COLORS.length)],
      alpha: 0.22 + Math.random()*0.38,
      ellipse: 0.52 + Math.random()*0.22,
      ox: jx,
      oy: jy,
      changePhase: Math.random()*Math.PI*2
    });
  }
  // Ordenar por font para batchear ctx.font (6 grupos máx) — reduce 120 sets -> ~6 sets por frame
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

// pausa si pestaña oculta — eficiencia + ahorro batería
document.addEventListener('visibilitychange', ()=>{
  isPaused = document.hidden;
  if(!isPaused && !rafId) rafId = requestAnimationFrame(draw);
});
// pausa si no está visible (fuera de viewport) — IntersectionObserver ligero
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
  if(isPaused) return; // no re-schedulear si pausado — ahorra 60 raf/s en background
  // throttle a ~30fps — pero sin doble RAF cuando se hace throttle: re-schedulear una sola vez
  if(now - lastFrame < 33){
    rafId = requestAnimationFrame(draw);
    return;
  }
  lastFrame = now;
  frameCount++;

  // estela sutil — mismo efecto con menos opacidad = menos overdraw percibido
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; // antes 0.16, un poco más opaco = rastro más corto = menos ghosting y menos fill acumulado
  ctx.fillRect(0,0,w,h);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const t = now * 0.0004;

  // Batching: track estado actual para evitar set innecesario
  let curFont = "";
  let curShadow = -1; // -1 fuerza set inicial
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

    // Determinístico en lugar de Math.random() por frame (ahorra 7200 random/s)
    // cambio de char ~1.1% — antes 1.2% aleatorio
    if( (frameCount + i * 37) % 91 === 0 ){
      p.char = CHARS[(frameCount + i) % CHARS.length];
    }

    // brillo ~1% determinístico — antes 1.5% random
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
    // globalAlpha es float, no batch perfecto pero evitamos set si igual (raro)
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
  // reset minimo
  if(curAlpha !== 1) ctx.globalAlpha = 1;
  if(curShadow !== 0) ctx.shadowBlur = 0;

  // anillos guía — dibujar cada 2 frames para ahorrar 50% stroke cost (imperceptible a 30fps)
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
  // estático elegante sin animación — usa font cacheado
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

// — View routing: pestañas en desktop, scroll con snap en móvil —
const views = [...document.querySelectorAll('.view')];
const navBtns = [...document.querySelectorAll('[data-nav]')];
const indicator = document.querySelector('.pill-nav__indicator');
const pillNav = document.querySelector('.pill-nav');
const viewport = document.querySelector('.viewport');
const mobileScrollQuery = window.matchMedia('(max-width: 520px)');
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const isMobileScroll = ()=> mobileScrollQuery.matches;

let current = 'home';
let scrollRaf = 0;
let scrollTarget = null;
let scrollEndTimer = 0;

function updateIndicator(){
  const activeBtn = pillNav.querySelector('.pill-nav__btn.is-active');
  if(!activeBtn || !indicator) return;
  const navRect = pillNav.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  const left = btnRect.left - navRect.left;
  indicator.style.width = btnRect.width + 'px';
  indicator.style.transform = `translateX(${left}px)`;
}

function setNavActive(name){
  document.querySelectorAll('.pill-nav__btn').forEach(b=>{
    b.classList.toggle('is-active', b.dataset.nav===name);
  });
  updateIndicator();
}

function markActive(name, {push=false}={}){
  current = name;
  views.forEach(v=> v.classList.toggle('is-active', v.dataset.view===name));
  setNavActive(name);
  document.dispatchEvent(new CustomEvent('viewchange', { detail: { view: name } }));
  if(push){
    try{ history.replaceState({view:name}, '', `#${name}`); }catch(e){}
  }
}

function updateActiveFromScroll(){
  if(!isMobileScroll()) return;
  const marker = viewport.getBoundingClientRect().top + viewport.clientHeight * 0.38;
  let active = views[0];
  for(const v of views){
    if(v.getBoundingClientRect().top <= marker) active = v;
  }
  if(active){
    const name = active.dataset.view;
    if(name !== current) markActive(name, {push:true});
  }
}

function scrollToView(name, {smooth=true, push=false}={}){
  const target = views.find(v=>v.dataset.view===name);
  if(!target) return;
  const behavior = smooth && !reducedMotionQuery.matches ? 'smooth' : 'auto';

  if(behavior === 'smooth'){
    scrollTarget = name;
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(()=>{
      if(scrollTarget === name){
        scrollTarget = null;
        updateActiveFromScroll();
      }
    }, 900);
  }

  target.scrollIntoView({ behavior, block: 'start' });
  markActive(name, {push});
}

function setView(name, {push=true}={}){
  if(!views.some(v=>v.dataset.view===name)) return;

  if(isMobileScroll()){
    scrollToView(name, { smooth:true, push });
    return;
  }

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
  document.dispatchEvent(new CustomEvent('viewchange', { detail: { view: name } }));
  if(push){
    try{ history.pushState({view:name}, '', `#${name}`); }catch(e){}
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

// Scroll móvil: actualiza píldora activa y URL sin recargar
viewport.addEventListener('scroll', ()=>{
  if(!isMobileScroll() || scrollTarget) return;
  if(scrollRaf) return;
  scrollRaf = requestAnimationFrame(()=>{
    scrollRaf = 0;
    if(!scrollTarget) updateActiveFromScroll();
  });
}, {passive:true});

viewport.addEventListener('scrollend', ()=>{
  if(!isMobileScroll() || !scrollTarget) return;
  clearTimeout(scrollEndTimer);
  scrollTarget = null;
  updateActiveFromScroll();
});

// Cambio entre modo pestañas y modo scroll (resize / rotación / devtools)
function syncMode(){
  if(!isMobileScroll()) return;
  views.forEach(v=> v.classList.remove('is-exiting'));
  requestAnimationFrame(()=>{
    const target = views.find(v=>v.dataset.view===current) || views[0];
    if(target) target.scrollIntoView({behavior:'auto', block:'start'});
    setNavActive(current);
    document.dispatchEvent(new CustomEvent('viewchange', { detail: { view: current } }));
  });
}

function handleModeChange(){
  scrollTarget = null;
  clearTimeout(scrollEndTimer);

  if(isMobileScroll()){
    syncMode();
    return;
  }

  // Al volver a desktop, restauramos la pestaña activa y el scroll del contenedor.
  viewport.scrollTop = 0;
  views.forEach(v=>{
    v.classList.toggle('is-active', v.dataset.view===current);
    v.classList.remove('is-exiting');
  });
  setNavActive(current);
  document.dispatchEvent(new CustomEvent('viewchange', { detail: { view: current } }));
  updateIndicator();
}

if(mobileScrollQuery.addEventListener){
  mobileScrollQuery.addEventListener('change', handleModeChange);
}else if(mobileScrollQuery.addListener){
  mobileScrollQuery.addListener(handleModeChange);
}

(function init(){
  const hash = location.hash.replace('#','');
  if(hash && views.some(v=>v.dataset.view===hash)){
    current = hash;
    views.forEach(v=> v.classList.toggle('is-active', v.dataset.view===hash));
    document.querySelectorAll('.pill-nav__btn').forEach(b=> b.classList.toggle('is-active', b.dataset.nav===hash));
  }
  requestAnimationFrame(()=> requestAnimationFrame(()=>{
    updateIndicator();
    if(isMobileScroll()){
      if(hash && views.some(v=>v.dataset.view===hash)){
        scrollToView(hash, { smooth:false, push:false });
      }else{
        setNavActive(current);
        updateActiveFromScroll();
      }
    }
  }));
  window.addEventListener('resize', updateIndicator);
  window.addEventListener('popstate', (e)=>{
    const v = e.state?.view || location.hash.replace('#','') || 'home';
    setView(v, {push:false});
  });
})();

// — Copy email —
const EMAIL = 'hola@svnchez.dev';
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
wireCopy('copyEmailBtn2', null);

// — Parallax sutil del orb con mouse — throttled + will-change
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

// — Descripción expandible: muestra la mitad del texto y revela el resto —
document.querySelectorAll('.project__more').forEach((btn)=>{
  const card = btn.closest('.project');
  const desc = document.getElementById(btn.getAttribute('aria-controls'));
  if(!card || !desc) return;

  let expanded = false;
  let halfH = 0;
  let fullH = 0;

  function measure(){
    // Medir el alto real sin restricción (sin animar durante el cálculo)
    desc.style.transition = 'none';
    desc.style.maxHeight = 'none';
    const lh = parseFloat(getComputedStyle(desc).lineHeight) || 20;
    const lines = Math.max(1, Math.round(desc.scrollHeight / lh));
    fullH = Math.round(lines * lh);
    halfH = Math.round(Math.max(4, Math.round(lines / 2)) * lh);
    // Solo mostramos la flecha si queda texto suficiente por ocultar
    const needsToggle = fullH - halfH > lh * 1.5;
    btn.hidden = !needsToggle;
    card.classList.toggle('is-clamped', needsToggle);
    if(!needsToggle) toggle(false);
    desc.style.maxHeight = (expanded ? fullH : halfH) + 'px';
    void desc.offsetHeight; // fuerza reflow antes de reactivar la transición
    desc.style.transition = '';
  }

  function toggle(next){
    expanded = typeof next === 'boolean' ? next : !expanded;
    card.classList.toggle('is-expanded', expanded);
    btn.setAttribute('aria-expanded', String(expanded));
    const label = expanded ? 'Ver menos' : 'Ver texto completo';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    desc.style.maxHeight = (expanded ? fullH : halfH) + 'px';
  }

  btn.addEventListener('click', ()=> toggle());

  let resizeT;
  window.addEventListener('resize', ()=>{
    clearTimeout(resizeT);
    resizeT = setTimeout(measure, 140);
  });

  measure();
  if(document.fonts && document.fonts.ready){
    document.fonts.ready.then(measure).catch(()=>{});
  }
  window.addEventListener('load', measure);
});

// — HERO GEOMÉTRICO — constelación NODOS interactiva (clic para activar en desktop) —
// Desktop: el hover no reacciona hasta el primer clic (evita tirones). Mobile: touch arrastra + click crea pulso.
(function(){
  const wrap = document.getElementById('heroGeometric');
  const stage = document.getElementById('geoStage');
  const gCanvas = document.getElementById('geoCanvas');
  if(!wrap || !stage || !gCanvas) return;
  const gctx = gCanvas.getContext('2d', {alpha: true});
  const prefersReducedGeo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  let geoRaf = 0, lastGeo = 0;
  let geoW = 560, geoH = 560, geoDpr = 1;

  // mouse normalizado a coordenadas canvas (0..geoW)
  const mouse = { x: -9999, y: -9999, active: false, isDown: false };
  // Desktop: el hover no interactúa hasta el primer clic. Touch no usa hover: activa directo.
  let mouseArmed = false;
  let interactionUntil = 0;
  let geoRunning = false;
  let stageVisible = true;
  let viewActive = current === 'home';

  function markActive(){
    interactionUntil = performance.now() + 1200;
  }

  let nodes = [];
  function initNodes(){
    // más nodos para área más grande: 10 (antes 8) para densidad premium
    const count = geoW > 460 ? 10 : 8;
    nodes = [];
    for(let i=0;i<count;i++){
      nodes.push({
        x: 32 + Math.random()*(geoW-64),
        y: 32 + Math.random()*(geoH-64),
        vx: (Math.random()-0.5)*0.34,
        vy: (Math.random()-0.5)*0.34,
        r: 1.9 + Math.random()*1.5,
        baseR: 1.9 + Math.random()*1.5,
        driftPhase: Math.random()*Math.PI*2,
        driftPhase2: Math.random()*Math.PI*2
      });
    }
  }

  let cachedRect = stage.getBoundingClientRect();
  function refreshRect(){ cachedRect = stage.getBoundingClientRect(); }

  function resizeGeo(){
    cachedRect = stage.getBoundingClientRect();
    geoW = Math.round(cachedRect.width) || 560;
    geoH = Math.round(cachedRect.height) || 560;
    // DPR reducido a 1.25 (antes 1.45) — mismo look nítido pero ~26% menos píxeles físicos al interactuar
    geoDpr = Math.min(window.devicePixelRatio||1, 1.25);
    if(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) geoDpr = Math.min(geoDpr, 1.0);
    // clamp para no crear canvas gigante en 4K (máx 640)
    if(geoW > 640) geoW = 640;
    if(geoH > 640) geoH = 640;
    gCanvas.width = Math.floor(geoW * geoDpr);
    gCanvas.height = Math.floor(geoH * geoDpr);
    gctx.setTransform(geoDpr,0,0,geoDpr,0,0);
    if(nodes.length===0) initNodes();
  }
  resizeGeo();
  // Actualizar rect cacheado sin forzar reflow en cada mousemove
  window.addEventListener('resize', ()=>{
    setTimeout(()=>{
      resizeGeo(); initNodes(); refreshRect();
      if(prefersReducedGeo) drawNodes(0, 1);
    }, 120);
  });
  window.addEventListener('scroll', refreshRect, {passive:true});
  // ResizeObserver es más preciso que solo resize para cambios de layout del stage
  try{ new ResizeObserver(refreshRect).observe(stage); }catch{}
  initNodes();

  // — Input — mouse / touch unificado — OPTIMIZADO: sin getBoundingClientRect por evento (evita layout thrash)
  function updateMouse(clientX, clientY){
    // usa rect cacheado — evita forced reflow que causaba jank al mover el mouse a 120Hz
    const rw = cachedRect.width || geoW;
    const rh = cachedRect.height || geoH;
    mouse.x = (clientX - cachedRect.left) * (geoW / rw);
    mouse.y = (clientY - cachedRect.top) * (geoH / rh);
    mouse.active = true;
    markActive();
  }
  // Coalescing de mousemove a 1 update por frame para no saturar con 120+ eventos/s
  let pendingMouse = null;
  let mouseRafPending = 0;
  function scheduleMouse(clientX, clientY){
    pendingMouse = {x: clientX, y: clientY};
    if(!mouseRafPending){
      mouseRafPending = requestAnimationFrame(()=>{
        mouseRafPending = 0;
        if(pendingMouse) updateMouse(pendingMouse.x, pendingMouse.y);
      });
    }
  }
  stage.addEventListener('mousemove', (e)=>{
    if(!mouseArmed) return;
    scheduleMouse(e.clientX, e.clientY);
  }, {passive:true});
  stage.addEventListener('mouseenter', (e)=>{
    if(!mouseArmed) return;
    refreshRect();
    updateMouse(e.clientX, e.clientY);
  });
  stage.addEventListener('mouseleave', ()=>{
    if(mouseRafPending){ cancelAnimationFrame(mouseRafPending); mouseRafPending=0; pendingMouse=null; }
    mouse.active = false;
    mouse.x = -9999; mouse.y = -9999;
  });
  stage.addEventListener('mousedown', ()=> {
    if(canHover) mouseArmed = true;
    mouse.isDown = true;
    refreshRect();
    markActive();
  });
  window.addEventListener('mouseup', ()=> { mouse.isDown = false; });

  // Touch — directo (ya es baja frecuencia)
  stage.addEventListener('touchstart', (e)=>{
    if(e.touches[0]) { refreshRect(); updateMouse(e.touches[0].clientX, e.touches[0].clientY); mouse.isDown = true; }
  }, {passive:true});
  stage.addEventListener('touchmove', (e)=>{
    if(e.touches[0]) updateMouse(e.touches[0].clientX, e.touches[0].clientY);
  }, {passive:true});
  stage.addEventListener('touchend', ()=>{
    mouse.isDown = false;
    // en mobile dejamos un fade del efecto 900ms antes de desactivar
    setTimeout(()=>{ if(!mouse.isDown) { mouse.active=false; mouse.x=-9999; } }, 900);
  }, {passive:true});

  // Click activa el hover (desktop) y genera pulso repulsivo — usa distSq para culling
  stage.addEventListener('click', (e)=>{
    if(canHover) mouseArmed = true;
    refreshRect();
    updateMouse(e.clientX, e.clientY);
    const pulseR = Math.max(130, geoW*0.24);
    const pulseRSq = pulseR*pulseR;
    for(const n of nodes){
      const dx = n.x - mouse.x, dy = n.y - mouse.y, distSq = dx*dx+dy*dy;
      if(distSq < pulseRSq && distSq > 4){
        const d = Math.sqrt(distSq);
        const f = (1 - d/pulseR) * 2.6;
        n.vx += (dx/d) * f;
        n.vy += (dy/d) * f;
      }
    }
  });

  function drawNodes(now = 0, frameScale = 1){
    const linkDist = Math.max(118, geoW*0.26); // escala con tamaño: 560->145, 340->118
    const linkDistSq = linkDist * linkDist;
    const mouseDist = linkDist;
    const mouseDistSq = mouseDist * mouseDist;
    // Precomputar factores que no dependen del nodo — evita 10x Math.pow por frame
    const friction = Math.pow(0.992, frameScale);
    const rLerp = 1 - Math.pow(0.92, frameScale);
    const t18 = now * 0.00018;
    const t15 = now * 0.00015;
    const t001 = now * 0.001;

    // física + interacción + deriva autónoma lenta
    for(const n of nodes){
      // deriva autónoma aleatoria lenta — siempre, aunque no haya mouse
      const drift = 0.009 * frameScale;
      n.vx += Math.cos(t18 + n.driftPhase) * drift;
      n.vy += Math.sin(t15 + n.driftPhase2) * drift;
      // micro jitter ocasional para que no sea perfectamente sinusoidal
      if((t001 + n.driftPhase) % 2 < 0.015){
        n.vx += (Math.random()-0.5)*0.04 * frameScale;
        n.vy += (Math.random()-0.5)*0.04 * frameScale;
      }

      if(mouse.active){
        const dx = n.x - mouse.x, dy = n.y - mouse.y;
        const distSq = dx*dx + dy*dy;
        if(distSq < mouseDistSq){
          const d = Math.sqrt(distSq) || 0.1;
          const strength = mouse.isDown ? 0.095 : 0.038;
          const f = (1 - d/mouseDist) * strength * 18 * frameScale;
          n.vx += (dx/d) * f * 0.18;
          n.vy += (dy/d) * f * 0.18;
          n.r = n.baseR + (1 - d/mouseDist)*1.2;
        } else {
          n.r += (n.baseR - n.r)*rLerp;
        }
      } else {
        n.r += (n.baseR - n.r)*rLerp;
      }

      n.vx *= friction;
      n.vy *= friction;
      // clamp velocidad — usa sqrt solo una vez por nodo
      const spSq = n.vx*n.vx + n.vy*n.vy;
      if(spSq > 3.61){ // 1.9^2
        const sp = Math.sqrt(spSq);
        n.vx = (n.vx/sp)*1.9; n.vy = (n.vy/sp)*1.9;
      } else if(spSq < 0.0036){ // 0.06^2
        n.vx += Math.cos(n.driftPhase)*0.015 * frameScale;
        n.vy += Math.sin(n.driftPhase2)*0.015 * frameScale;
      }
      n.x += n.vx * frameScale; n.y += n.vy * frameScale;

      // rebote elástico suave en bordes (16px margen)
      if(n.x < 16){ n.x=16; n.vx*=-1; }
      if(n.x > geoW-16){ n.x=geoW-16; n.vx*=-1; }
      if(n.y < 16){ n.y=16; n.vy*=-1; }
      if(n.y > geoH-16){ n.y=geoH-16; n.vy*=-1; }
    }

    gctx.clearRect(0,0,geoW,geoH);

    // líneas entre nodos — usa distSq para culling, sqrt solo si está dentro del rango
    gctx.lineWidth = 1;
    for(let i=0;i<nodes.length;i++){
      for(let j=i+1;j<nodes.length;j++){
        const a=nodes[i], b=nodes[j];
        const dx=a.x-b.x, dy=a.y-b.y, distSq=dx*dx+dy*dy;
        if(distSq < linkDistSq){
          const d = Math.sqrt(distSq);
          const alpha = (1 - d/linkDist)*0.30;
          gctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          gctx.beginPath(); gctx.moveTo(a.x,a.y); gctx.lineTo(b.x,b.y); gctx.stroke();
        }
      }
    }
    // líneas mouse -> nodos — 1 solo setLineDash por frame en lugar de toggle por nodo
    if(mouse.active){
      gctx.setLineDash([2,4]);
      for(const n of nodes){
        const dx=n.x-mouse.x, dy=n.y-mouse.y, distSq=dx*dx+dy*dy;
        if(distSq < mouseDistSq){
          const d = Math.sqrt(distSq);
          const alpha = (1 - d/mouseDist)*0.34;
          gctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          gctx.beginPath(); gctx.moveTo(mouse.x, mouse.y); gctx.lineTo(n.x, n.y); gctx.stroke();
        }
      }
      gctx.setLineDash([]);
      // cursor halo — mismo look pero sin shadow extra durante el fill exterior
      gctx.fillStyle = mouse.isDown ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.055)';
      gctx.beginPath(); gctx.arc(mouse.x, mouse.y, mouse.isDown ? 22 : 16, 0, Math.PI*2); gctx.fill();
      gctx.strokeStyle = mouse.isDown ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.13)';
      gctx.beginPath(); gctx.arc(mouse.x, mouse.y, mouse.isDown ? 22 : 16, 0, Math.PI*2); gctx.stroke();
      gctx.fillStyle = '#fff';
      gctx.shadowColor='rgba(255,255,255,0.55)'; gctx.shadowBlur=7;
      gctx.beginPath(); gctx.arc(mouse.x, mouse.y, 2.2, 0, Math.PI*2); gctx.fill();
      gctx.shadowBlur=0;
    }

    // nodos — OPTIMIZADO: batcheo de shadowBlur (antes 10 cambios por frame, ahora 2)
    // 1) halos exteriores sin sombra — 1 pasada sin cambios de shadow
    gctx.shadowBlur = 0;
    for(const n of nodes){
      const dxN = n.x - mouse.x, dyN = n.y - mouse.y;
      const isNearMouse = mouse.active && (dxN*dxN + dyN*dyN < 2704); // 52^2
      gctx.fillStyle = isNearMouse ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.07)';
      gctx.beginPath(); gctx.arc(n.x, n.y, n.r+5, 0, Math.PI*2); gctx.fill();
    }
    // 2) cores con sombra — 2 pasadas batcheadas (near=blur 9, far=blur 6) idéntico visual, 80% menos costo
    gctx.fillStyle = '#fff';
    gctx.shadowColor='rgba(255,255,255,0.45)';
    // near nodes
    gctx.shadowBlur = 9;
    for(const n of nodes){
      const dxN = n.x - mouse.x, dyN = n.y - mouse.y;
      if(mouse.active && (dxN*dxN + dyN*dyN < 2704)){
        gctx.beginPath(); gctx.arc(n.x, n.y, n.r, 0, Math.PI*2); gctx.fill();
      }
    }
    // far nodes
    gctx.shadowBlur = 6;
    for(const n of nodes){
      const dxN = n.x - mouse.x, dyN = n.y - mouse.y;
      if(!(mouse.active && (dxN*dxN + dyN*dyN < 2704))){
        gctx.beginPath(); gctx.arc(n.x, n.y, n.r, 0, Math.PI*2); gctx.fill();
      }
    }
    gctx.shadowBlur=0;
    // 3) anillos exteriores
    for(const n of nodes){
      const dxN = n.x - mouse.x, dyN = n.y - mouse.y;
      const isNearMouse = mouse.active && (dxN*dxN + dyN*dyN < 2704);
      gctx.strokeStyle = isNearMouse ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.15)';
      gctx.beginPath(); gctx.arc(n.x, n.y, n.r+3.2, 0, Math.PI*2); gctx.stroke();
    }
  }

  function loop(now){
    if(!geoRunning) return;
    if(prefersReducedGeo){
      drawNodes(now, 1);
      return;
    }
    // 60fps al interactuar (clic/arrastre/hover activo); 30fps en reposo.
    const minDelta = now < interactionUntil ? 16 : 33;
    if(now - lastGeo < minDelta){ geoRaf = requestAnimationFrame(loop); return; }
    // frameScale normaliza la física a 32ms: misma velocidad a 30 o 60fps.
    const frameScale = lastGeo ? Math.min(2, Math.max(0.25, (now - lastGeo) / 32)) : 1;
    lastGeo = now;
    drawNodes(now, frameScale);
    geoRaf = requestAnimationFrame(loop);
  }

  function startGeo(){
    if(geoRunning || prefersReducedGeo) return;
    geoRunning = true;
    lastGeo = 0;
    geoRaf = requestAnimationFrame(loop);
  }

  function stopGeo(){
    geoRunning = false;
    if(geoRaf){ cancelAnimationFrame(geoRaf); geoRaf = 0; }
  }

  function syncGeo(){
    if(viewActive && stageVisible) startGeo();
    else stopGeo();
  }

  // Estado inicial: si la página cargó en otra vista, no animar.
  if(prefersReducedGeo){
    drawNodes(0, 1);
  } else {
    syncGeo();
  }

  // Pausa si el stage no está visible o si no estamos en Inicio (ahorro)
  try{
    const io = new IntersectionObserver((entries)=>{
      for(const e of entries){
        if(e.target===stage){
          stageVisible = e.isIntersecting;
          syncGeo();
        }
      }
    }, {threshold:0});
    io.observe(stage);
  }catch{}

  document.addEventListener('viewchange', (e)=>{
    viewActive = !!e.detail && e.detail.view === 'home';
    syncGeo();
  });
})();
