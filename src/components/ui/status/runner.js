import { RUNNER_ART } from './runnerArt';

// The game paints only transforms; React receives the score at 10Hz and actual phase changes.
// All art is local. Keyboard listeners belong to the focused game, never the whole document.
export const OBSTACLES = [
  { src: RUNNER_ART['/icons/requester/folder-permission.svg'], name: 'תיקיית הרשאות', width: 48, height: 50 },
  { src: RUNNER_ART['/icons/requester/it.svg'], name: 'מחשב', width: 53, height: 49 },
  { src: RUNNER_ART['/icons/domains/3.svg'], name: 'ציוד', width: 48, height: 51 },
  { src: RUNNER_ART['/icons/requester/clearance-grant.svg'], name: 'כרטיס גישה', width: 45, height: 59 },
  { src: RUNNER_ART['/icons/domains/8.svg'], name: 'הובלה', width: 62, height: 49 },
  { src: RUNNER_ART['/icons/requester/removable-media.svg'], name: 'מדיה נתיקה', width: 43, height: 43 },
];

export function createRunner({ scene, player, ground, slots, onScore, onPhase }) {
  const FLOOR = 57, PLAYER_X = 94, GRAVITY = 1750, JUMP = 650;
  let phase = 'idle', width = 900, frame = 0, previous = 0, distance = 0, elapsed = 0;
  let jumpHeight = 0, jumpVelocity = 0, nextSpawn = 1.2, cleared = 0, lastReport = -1, obstacleIndex = 0;
  let obstacles = [], destroyed = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function setPhase(value) {
    phase = value; scene.dataset.phase = value; onPhase(value);
  }

  function measure() { width = scene.clientWidth; }
  const resize = new ResizeObserver(measure);
  resize.observe(scene); measure();

  function paint() {
    player.style.transform = `translate3d(0,${-jumpHeight}px,0)`;
    player.dataset.airborne = jumpHeight > 1 ? 'true' : 'false';
    ground.style.transform = reduce.matches ? 'none' : `translate3d(${-distance % 160}px,0,0)`;
    for (const slot of slots) slot.style.visibility = 'hidden';
    for (const obstacle of obstacles) {
      obstacle.slot.style.visibility = 'visible';
      obstacle.slot.style.transform = `translate3d(${obstacle.x}px,0,0)`;
    }
  }

  function report() {
    const score = Math.floor(distance / 12);
    if (score !== lastReport) { lastReport = score; onScore({ score, cleared, speed: Math.round(230 + Math.min(elapsed * 4, 160)) }); }
  }

  function spawn() {
    const free = slots.find((slot) => !obstacles.some((item) => item.slot === slot));
    if (!free) return;
    // Predictable introduction, then cycle through the system's own objects as the pace grows.
    const type = OBSTACLES[obstacleIndex++ % OBSTACLES.length];
    free.style.width = `${type.width}px`; free.style.height = `${type.height}px`;
    const img = free.querySelector('img');
    img.src = type.src;
    obstacles.push({ ...type, slot: free, x: width + 20, counted: false });
  }

  function stop() { cancelAnimationFrame(frame); frame = 0; previous = 0; }

  function loop(now) {
    frame = 0;
    if (destroyed || phase !== 'running') return;
    const dt = Math.min((now - (previous || now)) / 1000, .035);
    previous = now;
    elapsed += dt;
    const speed = 230 + Math.min(elapsed * 4, 160);
    distance += speed * dt;
    if (jumpHeight > 0 || jumpVelocity > 0) {
      jumpHeight += jumpVelocity * dt - GRAVITY * dt * dt / 2;
      jumpVelocity -= GRAVITY * dt;
      if (jumpHeight <= 0) { jumpHeight = 0; jumpVelocity = 0; }
    }
    nextSpawn -= dt;
    if (nextSpawn <= 0) { spawn(); nextSpawn = 1.45 + (obstacleIndex % 3) * .2; }
    for (const obstacle of obstacles) {
      obstacle.x -= speed * dt;
      // Hitboxes sit inside the drawn object, so near misses feel fair rather than catching transparent SVG padding.
      const overlapsX = PLAYER_X + 49 > obstacle.x + 9 && PLAYER_X + 13 < obstacle.x + obstacle.width - 9;
      if (overlapsX && jumpHeight + 10 < obstacle.height - 9) {
        paint(); report(); setPhase('over'); return;
      }
      if (!obstacle.counted && obstacle.x + obstacle.width < PLAYER_X + 13) { obstacle.counted = true; cleared++; }
    }
    obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -10);
    paint();
    // Score display is independent of rendering; it never delays a jump or changes collision timing.
    if (Math.floor(elapsed * 10) !== Math.floor((elapsed - dt) * 10)) report();
    frame = requestAnimationFrame(loop);
  }

  function jump() {
    if (phase === 'idle' || phase === 'over') start();
    if (phase !== 'running' || jumpHeight > 1) return;
    jumpVelocity = JUMP;
    jumpHeight = .1;
    paint();
  }

  function start() {
    stop(); distance = 0; elapsed = 0; jumpHeight = 0; jumpVelocity = 0; nextSpawn = 1.2;
    cleared = 0; lastReport = -1; obstacleIndex = 0; obstacles = [];
    setPhase('running'); report(); paint(); frame = requestAnimationFrame(loop);
  }

  function pause() { if (phase !== 'running') return; stop(); setPhase('paused'); }
  function resume() { if (phase !== 'paused') return; setPhase('running'); previous = 0; frame = requestAnimationFrame(loop); }
  function togglePause() { if (phase === 'running') pause(); else if (phase === 'paused') resume(); }

  function key(event) {
    if (event.target.closest('button, a, input, textarea')) return;
    if (event.code === 'Space' || event.code === 'ArrowUp') { event.preventDefault(); if (!event.repeat) jump(); }
    if (event.code === 'Escape') { event.preventDefault(); togglePause(); }
  }
  function press(event) {
    if (event.target.closest('button, a') || event.button !== 0) return;
    scene.focus({ preventScroll: true }); jump();
  }
  function hidden() { if (document.hidden) pause(); }
  function changeMotion() { paint(); }
  scene.addEventListener('keydown', key);
  scene.addEventListener('pointerdown', press);
  document.addEventListener('visibilitychange', hidden);
  reduce.addEventListener('change', changeMotion);
  scene.dataset.phase = 'idle'; paint();

  return {
    start, jump, togglePause,
    destroy() {
      destroyed = true; stop(); resize.disconnect();
      scene.removeEventListener('keydown', key); scene.removeEventListener('pointerdown', press);
      document.removeEventListener('visibilitychange', hidden);
      reduce.removeEventListener('change', changeMotion);
    },
    // Dimensions shared by the drawing so the feet, collision floor and scenery cannot drift apart.
    floor: FLOOR,
  };
}
