// Zero gravity: a lively entrance settles into slow drifting; a moving mouse nudges nearby icons without grabbing.
// The copy is a solid obstacle, so an icon can never obscure the heading or the recovery links.
export function createIconPhysics(stage, obstacleElement, elements) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, obstacle;
  let bodies = [], frame = 0, lastTime = 0, elapsed = 0, paused = false, destroyed = false, pointer = null;
  let seed = 403;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  function measure() {
    const rect = stage.getBoundingClientRect();
    const copy = obstacleElement.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    obstacle = { left: copy.left - rect.left - 14, top: copy.top - rect.top - 12, right: copy.right - rect.left + 14, bottom: copy.bottom - rect.top + 14 };
    bodies.forEach((b) => { b.x = clamp(b.x, b.r, width - b.r); b.y = Math.min(b.y, height - b.r); });
  }

  function reset() {
    seed = 403;
    elapsed = 0;
    pointer = null;
    measure();
    const count = width < 600 ? 28 : 54;
    bodies = elements.slice(0, count).map((element, i) => {
      const r = (width < 600 ? 17 : 22) + random() * (width < 600 ? 8 : 12);
      let x, y;
      for (let attempt = 0; attempt < 100; attempt++) {
        x = r + random() * (width - r * 2);
        y = r + 65 + random() * Math.max(1, height - r * 2 - 140);
        if (x + r < obstacle.left || x - r > obstacle.right || y + r < obstacle.top || y - r > obstacle.bottom) break;
      }
      const direction = random() * Math.PI * 2;
      const speed = 65 + random() * 65;
      const b = { element, r, x, y,
        vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed, angle: (random() - .5) * 2, spin: (random() - .5) * 1.2,
        release: 0, index: i };
      element.style.width = `${r * 2}px`;
      element.style.height = `${r * 2}px`;
      element.style.display = 'block';
      return b;
    });
    elements.slice(count).forEach((element) => { element.style.display = 'none'; });
    if (motion.matches) arrangeStill();
    paint();
  }

  function arrangeStill() {
    bodies.forEach((b) => { b.vx = 0; b.vy = 0; copyCollision(b); });
  }

  function paint() {
    for (const b of bodies) {
      b.element.style.transform = `translate3d(${(b.x - b.r).toFixed(2)}px,${(b.y - b.r).toFixed(2)}px,0) rotate(${b.angle.toFixed(3)}rad)`;
      b.element.style.visibility = b.release <= elapsed || motion.matches ? 'visible' : 'hidden';
    }
  }

  function copyCollision(b) {
    const ox = clamp(b.x, obstacle.left, obstacle.right);
    const oy = clamp(b.y, obstacle.top, obstacle.bottom);
    let dx = b.x - ox, dy = b.y - oy;
    const distance = Math.hypot(dx, dy);
    if (distance >= b.r) return;
    let penetration;
    if (distance > .001) { dx /= distance; dy /= distance; penetration = b.r - distance; }
    else {
      const edges = [b.x - obstacle.left, obstacle.right - b.x, b.y - obstacle.top, obstacle.bottom - b.y];
      const closest = edges.indexOf(Math.min(...edges));
      dx = closest === 0 ? -1 : closest === 1 ? 1 : 0;
      dy = closest === 2 ? -1 : closest === 3 ? 1 : 0;
      penetration = b.r + edges[closest];
    }
    b.x += dx * penetration; b.y += dy * penetration;
    const velocity = b.vx * dx + b.vy * dy;
    if (velocity < 0) { b.vx -= 2 * velocity * dx; b.vy -= 2 * velocity * dy; }
  }

  function tick(dt) {
    elapsed += dt;
    for (const b of bodies) {
      if (b.release > elapsed) continue;
      // Let the entrance breathe for three seconds, then dissipate momentum (including a mouse nudge).
      // A small floor preserves the weightless drift instead of leaving everything motionless.
      if (elapsed > 3) {
        const damping = Math.exp(-.28 * dt);
        b.vx *= damping; b.vy *= damping; b.spin *= Math.exp(-.16 * dt);
      }
      const minimum = elapsed > 3 ? 14 : 45;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < minimum) {
        const direction = speed > .01 ? Math.atan2(b.vy, b.vx) : b.index * 2.39996;
        b.vx = Math.cos(direction) * minimum; b.vy = Math.sin(direction) * minimum;
      } else if (speed > 350) { b.vx *= 350 / speed; b.vy *= 350 / speed; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.angle += b.spin * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); b.spin *= -1; }
      if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx); b.spin *= -1; }
      if (b.y < b.r + 65) { b.y = b.r + 65; b.vy = Math.abs(b.vy); }
      if (b.y > height - b.r) {
        b.y = height - b.r;
        b.vy = -Math.abs(b.vy);
      }
      copyCollision(b);
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (a.release > elapsed) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (b.release > elapsed) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const rr = a.r + b.r;
          if (Math.abs(dx) >= rr || Math.abs(dy) >= rr) continue;
          const distance = Math.hypot(dx, dy);
          if (distance >= rr || distance < .001) continue;
          const nx = dx / distance, ny = dy / distance;
          const overlap = (rr - distance) / 2;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relative < 0) {
            const impulse = -relative;
            a.vx -= impulse * nx; a.vy -= impulse * ny;
            b.vx += impulse * nx; b.vy += impulse * ny;
            a.spin = clamp(a.spin + a.vx * .0003, -1.5, 1.5);
            b.spin = clamp(b.spin + b.vx * .0003, -1.5, 1.5);
          }
        }
        a.x = clamp(a.x, a.r, width - a.r);
        a.y = clamp(a.y, a.r + 65, height - a.r);
        copyCollision(a);
      }
    }
  }

  function loop(now) {
    frame = 0;
    if (destroyed || paused || motion.matches || document.hidden) return;
    const dt = Math.min((now - (lastTime || now)) / 1000, .033);
    lastTime = now;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) tick(dt / steps);
    paint();
    frame = requestAnimationFrame(loop);
  }

  function resume() {
    if (frame || destroyed || paused || motion.matches || document.hidden) return;
    lastTime = 0;
    frame = requestAnimationFrame(loop);
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function move(event) {
    if (paused || motion.matches || event.pointerType !== 'mouse') return;
    const p = point(event);
    const previous = pointer;
    pointer = { ...p, time: event.timeStamp };
    if (!previous || event.timeStamp - previous.time > 150) return;
    const mx = p.x - previous.x, my = p.y - previous.y;
    const travel = Math.hypot(mx, my);
    if (travel < .5) return;
    for (const b of bodies) {
      // Test the whole mouse path, so a quick sweep cannot skip over a small icon between pointer events.
      const t = clamp(((b.x - previous.x) * mx + (b.y - previous.y) * my) / (travel * travel), 0, 1);
      const dx = b.x - (previous.x + mx * t), dy = b.y - (previous.y + my * t);
      const distance = Math.hypot(dx, dy), radius = b.r + 65;
      if (distance >= radius) continue;
      const falloff = (1 - distance / radius) ** 2;
      const nx = distance > .1 ? dx / distance : mx / travel;
      const ny = distance > .1 ? dy / distance : my / travel;
      const impulse = Math.min(80, travel * 2.4) * falloff;
      b.vx += nx * impulse + mx * .15 * falloff;
      b.vy += ny * impulse + my * .15 * falloff;
      b.spin = clamp(b.spin + (mx * ny - my * nx) * .008 * falloff, -1.5, 1.5);
    }
  }
  function clearPointer() { pointer = null; }
  function visibility() { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; clearPointer(); } else resume(); }
  function changeMotion() { clearPointer(); cancelAnimationFrame(frame); frame = 0; reset(); resume(); }
  const resize = new ResizeObserver(() => {
    const wasSmall = width < 600;
    measure();
    if (wasSmall !== (width < 600)) { clearPointer(); reset(); }
    else if (motion.matches) arrangeStill();
    paint();
  });
  resize.observe(stage); resize.observe(obstacleElement);
  stage.addEventListener('pointermove', move, { passive: true });
  stage.addEventListener('pointerleave', clearPointer);
  document.addEventListener('visibilitychange', visibility);
  motion.addEventListener('change', changeMotion);
  reset(); resume();

  return {
    setPaused(value) { paused = value; clearPointer(); if (value) { cancelAnimationFrame(frame); frame = 0; } else resume(); },
    reset() { reset(); resume(); },
    destroy() {
      destroyed = true; clearPointer(); cancelAnimationFrame(frame); resize.disconnect();
      stage.removeEventListener('pointermove', move); stage.removeEventListener('pointerleave', clearPointer);
      document.removeEventListener('visibilitychange', visibility); motion.removeEventListener('change', changeMotion);
    },
  };
}
