const zone = document.getElementById('zone');
const yesBtn = document.getElementById('yesBtn');
const noBtn = document.getElementById('noBtn');
const result = document.getElementById('result');
const hint = document.getElementById('hint');
let noIsActive = true; // when false, the "No" button has been replaced and should not move

// remember original art src so we can restore it after revert
const artElInit = document.querySelector('.art');
const originalArtSrc = artElInit ? artElInit.src : '';

// No button proximity-based disable state
let noDisabled = false;
let _noDisableTimeout = null;
const NO_DISABLE_MS = 3000;        // disabled duration (3s)
const NO_DISABLE_PROXIMITY = 8;    // within this many pixels, disable
const NO_ENABLE_DISTANCE = 80;     // distance to mouse to re-enable immediately
const NO_DISABLE_GIF = 'https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExM3J6dWI2cHJhdGY2ZDV2c2NsNXgzdW5zZmp3czd1enF1cGUzNXR1diZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/GAXXHdS0zXawVLOJLY/giphy.gif';

// Audio init helper — ensures AudioContext is created/resumed after a user gesture
function getAudioCtx(){
  if (window._audioCtx) return window._audioCtx;
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)();
    window._audioCtx = c;
    return c;
  } catch (e) { return null; }
}
// Ensure first user gesture resumes audio context (bypass autoplay restrictions)
document.addEventListener('pointerdown', () => {
  const c = getAudioCtx();
  if (c && c.state === 'suspended') c.resume();
}, { once: true, capture: true });


/* ---------- CONFETTI ---------- */
const confettiCanvas = document.getElementById('confettiCanvas');
function resizeConfettiCanvas(){
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  confettiCanvas.width = Math.floor(window.innerWidth * dpr);
  confettiCanvas.height = Math.floor(window.innerHeight * dpr);
  confettiCanvas.style.width = '100vw';
  confettiCanvas.style.height = '100vh';
}
resizeConfettiCanvas();
window.addEventListener('resize', resizeConfettiCanvas);
window.addEventListener('orientationchange', ()=> setTimeout(resizeConfettiCanvas, 150));
const confettiInstance = confetti.create(confettiCanvas, {resize: false, useWorker: true});
function fullScreenConfetti(){
  const end = Date.now() + 1600;
  (function frame(){
    confettiInstance({particleCount:12,spread:90,startVelocity:45,ticks:180,origin:{x:Math.random(),y:Math.random()*0.3}});
    if(Date.now() < end) requestAnimationFrame(frame);
  })();
  setTimeout(()=>{
    confettiInstance({particleCount:300,spread:140,startVelocity:60,ticks:220,origin:{x:0.5,y:0.55}});
  },300);
}

/* ---------- YES GROW on playfulness ---------- */
let yesScale = 1;
function growYes(){ yesScale = Math.min(2.2, yesScale + 0.1); yesBtn.style.transform = `translateY(-50%) scale(${yesScale})`; }

/* ---------- NO BUTTON INTERACTION ---------- */
function clamp(n,min,max){return Math.max(min,Math.min(max,n));}

function moveNo(px,py, opts = {}){
  if (noDisabled) return; // don't move while disabled

  const z = zone.getBoundingClientRect();
  // pick the visible .btn-no to compute current position
  const bEl = document.querySelector('.btn-no') || noBtn;
  if (!bEl) return;



  const b = bEl.getBoundingClientRect();

  let dx = (b.left + b.width/2) - px;
  let dy = (b.top + b.height/2) - py;
  let mag = Math.hypot(dx,dy) || 1;
  dx /= mag; dy /= mag;

  // aggressive mode pushes further and adds more randomness
  const multiplier = opts.aggressive ? 260 : 150;
  const jitter = opts.aggressive ? (Math.random()*80 - 40) : (Math.random()*40 - 20);

  let newLeft = (b.left - z.left) + dx * multiplier + jitter;
  let newTop  = (b.top - z.top) + dy * multiplier + jitter/2;

  newLeft = clamp(newLeft, 0, z.width - b.width);
  newTop  = clamp(newTop, 0, z.height - b.height);

  if (bEl.style){
    bEl.style.left = newLeft + 'px';
    bEl.style.top = newTop + 'px';
    bEl.style.transform = 'none';
  }

  growYes();
}

// Replacement of No with Yes has been disabled by configuration.
function replaceNoWithYes(){
  // intentionally no-op
  return;
}

function reenableNoButton(){
  if (!noDisabled) return;
  if (_noDisableTimeout) { clearTimeout(_noDisableTimeout); _noDisableTimeout = null; }

  const currentNo = document.querySelector('.btn-no');
  if (currentNo){
    currentNo.classList.remove('disabled');
    currentNo.removeAttribute('disabled');
  }
  const art = document.querySelector('.art');
  if (art && art.dataset._saved){ art.src = art.dataset._saved; delete art.dataset._saved; }

  noDisabled = false;
  console.info('No button re-enabled (early)');
}

function disableNoButton(reason){
  if (noDisabled) return;
  noDisabled = true;
  console.info('Disabling No button:', reason);

  const currentNo = document.querySelector('.btn-no');
  if (currentNo){
    currentNo.classList.add('disabled');
    currentNo.setAttribute('disabled','true');
  }

  // swap art to disabled GIF
  const art = document.querySelector('.art');
  if (art){
    art.dataset._saved = art.src || originalArtSrc;
    art.src = NO_DISABLE_GIF;
  }

  // schedule re-enable after NO_DISABLE_MS (unless pointer moves away earlier)
  _noDisableTimeout = setTimeout(()=>{
    reenableNoButton();
  }, NO_DISABLE_MS);
} 

// pointer (mouse/touch) proximity - disable when very close, re-enable when moving away
zone.addEventListener('pointermove', e => {
  const currentNo = document.querySelector('.btn-no');
  if (!currentNo) return;
  const b = currentNo.getBoundingClientRect();
  const d = Math.hypot((b.left + b.width/2) - e.clientX, (b.top + b.height/2) - e.clientY);

  // if very close, disable immediately
  if (!noDisabled && d < NO_DISABLE_PROXIMITY){
    disableNoButton('proximity');
    return;
  }

  // if disabled but mouse moved away sufficiently, re-enable early
  if (noDisabled && d > NO_ENABLE_DISTANCE){
    reenableNoButton();
    return;
  }

  // otherwise, let it dodge aggressively when the cursor approaches
  if (!noDisabled && d < 220){
    moveNo(e.clientX, e.clientY, {aggressive: true});
  }
}, {passive:true});

// also move when focusing via keyboard
noBtn.addEventListener('focus', (e)=>{
  if (!noIsActive) return;
  const rect = noBtn.getBoundingClientRect();
  moveNo(rect.left + rect.width/2, rect.top + rect.height/2);
  noBtn.blur();
});

// prevent clicks on No
noBtn.addEventListener('click', e => e.preventDefault());
noBtn.addEventListener('mousedown', e => { e.preventDefault(); if (noIsActive) moveNo(e.clientX, e.clientY); });

/* ---------- YES CLICK & VICTORY SOUND ---------- */
function playVictory(){
  try{
    const ctx = getAudioCtx();
    if (!ctx) return; // audio not available
    const master = ctx.createGain();
    master.connect(ctx.destination);
    master.gain.setValueAtTime(0.0001, ctx.currentTime);

    const notes = [523.25, 659.25, 783.99, 987.77]; // C5, E5, G5, B5 -- quick arpeggio
    const now = ctx.currentTime;

    // quick arpeggio - each note is short and punchy
    notes.forEach((freq, i) => {
      const t = now + i * 0.08;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const g = ctx.createGain();

      oscA.type = 'square'; // bright
      oscB.type = 'triangle'; // body
      oscA.frequency.setValueAtTime(freq, t);
      oscB.frequency.setValueAtTime(freq * 1.002, t); // slight detune

      oscA.connect(g); oscB.connect(g); g.connect(master);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

      oscA.start(t); oscB.start(t);
      oscA.stop(t + 0.28); oscB.stop(t + 0.28);
    });

    // bright final flourish
    const finalT = now + notes.length * 0.08;
    const os = ctx.createOscillator();
    const gs = ctx.createGain();
    os.type = 'sine'; os.frequency.setValueAtTime(1318.51, finalT); // E6
    os.connect(gs); gs.connect(master);
    gs.gain.setValueAtTime(0.0001, finalT);
    gs.gain.linearRampToValueAtTime(0.2, finalT + 0.01);
    gs.gain.exponentialRampToValueAtTime(0.0001, finalT + 0.9);
    os.start(finalT); os.stop(finalT + 0.95);

    // ensure master fades out after the jingle
    master.gain.linearRampToValueAtTime(0.0001, finalT + 1.0);
  }catch(e){ /* audio not available */ }
}

function createHearts(count = 8){
  const card = document.querySelector('.card');
  const rect = yesBtn.getBoundingClientRect();
  for(let i=0;i<count;i++){
    const h = document.createElement('div');
    h.className = 'heart';
    const offsetX = (Math.random()-0.5) * 60;
    const offsetY = (Math.random()-0.5) * 20;
    const left = rect.left + rect.width/2 - card.getBoundingClientRect().left + offsetX;
    const top = rect.top + rect.height/2 - card.getBoundingClientRect().top + offsetY;
    h.style.left = left + 'px';
    h.style.top = top + 'px';
    h.style.opacity = Math.random()*.2 + .8;
    h.style.transform += ' rotate(' + (Math.random()*40 - 20) + 'deg)';
    h.style.animationDelay = (Math.random()*0.2) + 's';
    card.appendChild(h);
    h.addEventListener('animationend', ()=> h.remove());
  }
}

function handleYes(){
  // fade out and hide the title text
  const titleEl = document.getElementById('title');
  if (titleEl){
    titleEl.style.transition = 'opacity .35s ease';
    titleEl.style.opacity = '0';
    setTimeout(()=> { titleEl.style.display = 'none'; }, 360);
  }

  // fade out the header art (SVG or IMG) when Yes is clicked
  const artEl = document.querySelector('.art');
  if (artEl){
    artEl.style.transition = 'opacity .35s ease';
    artEl.style.opacity = '0';
    setTimeout(()=> { artEl.style.display = 'none'; }, 360);
  }

  zone.style.display = 'none';
  hint.style.display = 'none';
  result.style.display = 'block';
  resizeConfettiCanvas();
  fullScreenConfetti();
  playVictory();
  createHearts(14);

  // After 6s replace the YAY section with the gift question and single gift GIF (avoid duplicates)
  setTimeout(()=>{
    const fw = document.querySelector('.fireworks');
    const newGif = 'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExdm1hYW94ZWNoeWd1ZnJndnZoaDFsajB2emd5ajJsazlqOGdlbXU3eCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/UO5elnTqo4vSg/giphy.gif';
    const h2 = result.querySelector('h2');
    const thanksEl = result.querySelector('.thanks');
    const gp = document.getElementById('giftPrompt');
    const gpBtn = gp ? gp.querySelector('#openGiftBtn') : null;

    // update heading
    if (h2) h2.textContent = 'Do you want a gift?';

    // hide thanks text in result
    if (thanksEl) thanksEl.style.display = 'none';

    // swap result's image to the gift gif (fade)
    if (fw){
      fw.style.transition = 'opacity .45s ease';
      fw.style.opacity = '0';
      setTimeout(()=>{
        fw.src = newGif;
        fw.style.opacity = '1';
      }, 450);
    }

    // ensure original giftPrompt stays hidden (avoid duplicate gif)
    if (gp) gp.hidden = true;

    // ensure a single "open gift" button is visible in the result area
    if (gpBtn){
      // remove any prior clone
      const existing = result.querySelector('#openGiftBtn');
      if (existing) existing.remove();
      const btnClone = gpBtn.cloneNode(true);
      const container = document.createElement('div');
      container.className = 'gift-actions';
      container.style.marginTop = '8px';
      container.appendChild(btnClone);
      result.appendChild(container);
    }

    // scroll into view for focus
    result.scrollIntoView({behavior: 'smooth', block: 'center'});
  }, 6000);
}

// GIFT: open overlay when user clicks "Click to open gift"
document.addEventListener('click', (e)=>{
  if (e.target && e.target.id === 'openGiftBtn'){
    const overlay = document.getElementById('giftOverlay');
    const overlayImg = document.getElementById('giftOverlayImg');
    if (overlay && overlayImg){
      overlayImg.src = 'https://media.giphy.com/media/v1.Y2lkPWVjZjA1ZTQ3bjcydDhzZ3p0ZXN4Zzc0cmQ3dzd2NTU0M2JqeTc3NTFwZ2ZuaG40aCZlcD12MV9naWZzX3JlbGF0ZWQmY3Q9Zw/XpNtk1aw9bePS/giphy.gif';
      overlay.hidden = false; overlay.setAttribute('aria-hidden','false');
      // hide the confetti canvas below the overlay visually
      confettiCanvas.style.zIndex = '10000';
    }
  }
  // clicking the overlay hides it
  if (e.target && (e.target.id === 'giftOverlay' || e.target.id === 'giftOverlayImg')){
    const overlay = document.getElementById('giftOverlay');
    if (overlay){ overlay.hidden = true; overlay.setAttribute('aria-hidden','true'); confettiCanvas.style.zIndex = '9999'; }
  }
});

yesBtn.addEventListener('click', handleYes);

// Accessibility: allow Enter/Space on buttons
[yesBtn, noBtn].forEach(btn => {
  btn.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } });
});

// No click does nothing now (we replace on hover instead)
function attachNoBehavior(el){
  el.classList.add('btn-no');
  el.setAttribute('aria-label','No (playful)');
  el.tabIndex = 0;

  el.addEventListener('click', e => { e.preventDefault(); if (noDisabled) return; });

  el.addEventListener('focus', ()=>{ if (noIsActive) {
    const rect = el.getBoundingClientRect(); moveNo(rect.left + rect.width/2, rect.top + rect.height/2, {aggressive:true}); el.blur(); }});
  el.addEventListener('mousedown', e => { e.preventDefault(); if (noIsActive) moveNo(e.clientX, e.clientY, {aggressive:true}); });
}

// attach behavior to initial No button
const initialNo = document.getElementById('noBtn');
if (initialNo) attachNoBehavior(initialNo);

// small friendly random movement occasionally to keep it playful (only if No is active)
setInterval(()=>{
  if (noIsActive && Math.random() < 0.35){
    const z = zone.getBoundingClientRect();
    const x = z.left + Math.random()*z.width;
    const y = z.top + Math.random()*z.height;
    moveNo(x,y, {aggressive: true});
  }
}, 2200);