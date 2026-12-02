'use client';

import { useEffect, useRef } from 'react';
import { EASE_BACK, EASE_IN_OUT, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { closeSandwich, isSandwich, makeSandwich, openSandwich } from './sandwichMake';
import { closePotLid, cookPot, isPot, openPotLid } from './potCook';
import { clearCar, enterCar, fillCar, isCarRide, leaveCar, mountCar, pickCar } from './carRide';
import { clearTruck, closeTruckDoor, isTruckUnloaded, isUnloadingTruck, openTruckDoor, unloadTruck } from './truckUnload';
import { ARTWORK } from './categoryArt';
import { setIncidentAlarm, startIncidentGlance, stopIncidentGlance } from './incidentEye';

const PRESSABLE_SCENES = [
  { is: isCarRide, enter: enterCar, leave: leaveCar, pick: pickCar, unpick: clearCar, mount: mountCar },
  { is: isUnloadingTruck, enter: openTruckDoor, leave: closeTruckDoor, pick: (svg) => unloadTruck(svg, { stay: true }), unpick: clearTruck, mount: (svg) => unloadTruck(svg, { stay: true }) },
  { is: isPot, enter: openPotLid, leave: closePotLid, pick: cookPot },
  { is: isSandwich, enter: openSandwich, leave: closeSandwich, pick: makeSandwich },
];

export const hasCategoryArtwork = (src) => Boolean(ARTWORK[src]);

const HOST = 'a[href], button, .ticket, .dgroup, .dtile, [role="button"], [role="option"]';

export function CategoryArtwork({ src, size, fallback = null, className = '', playOn = 'hover' }) {
  const ref = useRef(null);
  const artwork = ARTWORK[src];

  useEffect(() => {
    const svg = ref.current;
    const host = svg?.closest(HOST);
    if (!host || playOn === 'state') return undefined;
    const mouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (playOn === 'click' && svg.querySelector('[data-scene-part="incident-coin"]')) {
      const pressed = () => host.getAttribute('aria-pressed') === 'true';
      setIncidentAlarm(svg, pressed(), false);
      const watch = new MutationObserver(() => {
        if (pressed()) stopIncidentGlance(svg, false);
        setIncidentAlarm(svg, pressed(), true);
      });
      watch.observe(host, { attributes: true, attributeFilter: ['aria-pressed'] });
      const icon = host;
      const onEnter = (event) => {
        if (event.pointerType === 'mouse' && !pressed()) startIncidentGlance(svg);
      };
      const onLeave = () => stopIncidentGlance(svg);
      if (mouse) {
        icon.addEventListener('pointerenter', onEnter);
        icon.addEventListener('pointerleave', onLeave);
      }
      return () => {
        watch.disconnect();
        icon.removeEventListener('pointerenter', onEnter);
        icon.removeEventListener('pointerleave', onLeave);
        stopIncidentGlance(svg, false);
      };
    }
    if (playOn !== 'click' && isUnloadingTruck(svg)) {
      const onTruckEnter = (event) => {
        if (event.pointerType === 'mouse') unloadTruck(svg, { stay: true });
      };
      const onTruckLeave = () => clearTruck(svg);
      if (mouse) {
        host.addEventListener('pointerenter', onTruckEnter);
        host.addEventListener('pointerleave', onTruckLeave);
      }
      return () => {
        host.removeEventListener('pointerenter', onTruckEnter);
        host.removeEventListener('pointerleave', onTruckLeave);
      };
    }
    if (playOn !== 'click' && isCarRide(svg)) {
      const onEnter = (event) => { if (event.pointerType === 'mouse') fillCar(svg); };
      const onLeave = () => clearCar(svg);
      if (mouse) {
        host.addEventListener('pointerenter', onEnter);
        host.addEventListener('pointerleave', onLeave);
      }
      return () => {
        host.removeEventListener('pointerenter', onEnter);
        host.removeEventListener('pointerleave', onLeave);
      };
    }
    const scene = playOn === 'click' ? PRESSABLE_SCENES.find((candidate) => candidate.is(svg)) : null;
    if (scene) {
      const pressed = () => host.getAttribute('aria-pressed') === 'true';
      if (pressed()) scene.mount?.(svg);
      const watch = new MutationObserver(() => {
        if (pressed()) scene.pick(svg);
        else scene.unpick?.(svg);
      });
      watch.observe(host, { attributes: true, attributeFilter: ['aria-pressed'] });
      const onSceneEnter = (event) => {
        if (event.pointerType === 'mouse' && !pressed()) scene.enter(svg);
      };
      const onSceneLeave = () => {
        if (!pressed()) scene.leave(svg);
      };
      if (mouse) {
        host.addEventListener('pointerenter', onSceneEnter);
        host.addEventListener('pointerleave', onSceneLeave);
      }
      return () => {
        watch.disconnect();
        host.removeEventListener('pointerenter', onSceneEnter);
        host.removeEventListener('pointerleave', onSceneLeave);
      };
    }
    const onEnter = (event) => {
      if (event.pointerType !== 'mouse') return;
      if (playOn === 'click') previewArtwork(svg);
      else playArtwork(svg);
    };
    const onClick = () => playArtwork(svg);
    if (mouse) host.addEventListener('pointerenter', onEnter);
    if (playOn === 'click') host.addEventListener('click', onClick);
    return () => {
      host.removeEventListener('pointerenter', onEnter);
      host.removeEventListener('click', onClick);
    };
  }, [artwork, playOn]);

  if (!artwork) return fallback;
  return (
    <svg ref={ref} className={`category-artwork${playOn === 'state' ? ' art-state' : playOn === 'click' ? ' art-click' : ''} ${className}`.trim()} viewBox={artwork.viewBox} width={size} height={size} aria-hidden="true">
      {artwork.art}
    </svg>
  );
}

export function playCategoryArtwork(button) {
  const artwork = button.querySelector('.category-artwork, .ti');
  if (artwork) playArtwork(artwork);
}

function previewArtwork(artwork) {
  if (prefersReducedMotion() || artwork.querySelector('[data-scene-part="usb-cap"]') || isTruckUnloaded(artwork)) return;
  const lean = (element, to) => {
    for (const animation of element.getAnimations()) if (animation.id === 'category-preview') animation.cancel();
    const animation = element.animate([{ transform: 'none' }, { transform: to, offset: 0.45 }, { transform: 'none' }], { duration: 440, easing: EASE_IN_OUT });
    animation.id = 'category-preview';
  };
  const posed = [...artwork.querySelectorAll('.category-art-part')]
    .map((part) => [part, getComputedStyle(part).getPropertyValue('--art-preview').trim()])
    .filter(([, pose]) => pose && pose !== 'none');
  if (posed.length) {
    for (const [part, pose] of posed) lean(part, pose);
    return;
  }
  const coin = artwork.querySelector('[data-scene-part="incident-coin"]');
  if (coin) {
    lean(coin, 'scaleX(.55)');
    return;
  }
  const door = artwork.querySelector('[data-scene-part="garage-door"]');
  if (door) {
    lean(door, 'scaleY(.82)');
    return;
  }
  const main = artwork.querySelector('.category-art-food-top, [data-scene-part]:not(.category-art-scene-effect)');
  lean(main ?? artwork, 'translateY(-1.5px)');
}

function playArtwork(artwork) {

  for (const part of artwork.querySelectorAll('.category-art-part, .category-art-light, .category-art-food-top, .category-art-ingredient, [data-scene-part]')) {
    for (const animation of part.getAnimations()) {
      if (animation.id === 'category-selection') animation.cancel();
    }
  }

  const reduced = prefersReducedMotion();
  const animate = (element, frames, options) => {
    const animation = element.animate(frames, options);
    animation.id = 'category-selection';
  };

  for (const part of artwork.querySelectorAll('.category-art-light')) {
    animate(part, [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 580, easing: EASE_OUT });
  }

  if (reduced) return;
  const part = (name) => artwork.querySelector(`[data-scene-part="${name}"]`);
  if (part('usb-cap')) return;

  const floater = part('heart-0') ? 'heart' : part('tie-0') ? 'tie' : null;
  if (floater) {
    for (const i of [0, 1, 2]) {
      const heart = part(`${floater}-${i}`);
      heart.style.transformBox = 'fill-box';
      heart.style.transformOrigin = 'center';
      animate(heart, [
        { opacity: 0, transform: 'translateY(4px) scale(.5)' },
        { opacity: 1, transform: 'none', offset: 0.35 },
        { opacity: 0, transform: 'translateY(-5px) scale(.9)' },
      ], { duration: 900, delay: i * 150, easing: EASE_OUT });
    }
    return;
  }

  const door = part('safe-door');
  if (door) {
    const SAFE = 1500;
    animate(part('safe-dial'), [{ transform: 'none' }, { transform: 'rotate(-180deg)', offset: 0.3 }, { transform: 'rotate(-180deg)', offset: 0.8 }, { transform: 'none' }], { duration: SAFE, easing: EASE_IN_OUT });
    animate(door, [{ transform: 'none' }, { transform: 'none', offset: 0.2 }, { transform: 'scaleX(.16)', offset: 0.42 }, { transform: 'scaleX(.16)', offset: 0.8 }, { transform: 'none' }], { duration: SAFE, easing: EASE_IN_OUT });
    animate(part('safe-glow'), [{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 0.8, offset: 0.42 }, { opacity: 0.8, offset: 0.8 }, { opacity: 0 }], { duration: SAFE });
    const item = part('safe-item');
    item.style.transformBox = 'fill-box';
    item.style.transformOrigin = 'center';
    animate(item, [
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 0, transform: 'scale(.6)', offset: 0.36 },
      { opacity: 1, transform: 'translateY(-1px) scale(1.12)', offset: 0.55, easing: EASE_BACK },
      { opacity: 1, transform: 'translateY(-1px) scale(1.12)', offset: 0.78 },
      { opacity: 0, transform: 'scale(.6)' },
    ], { duration: SAFE });
    return;
  }

  const coin = part('incident-coin');
  if (coin) {
    const TURN = 1500;
    animate(coin, [
      { transform: 'scaleX(1)', easing: 'ease-in' },
      { transform: 'scaleX(0)', offset: 0.18, easing: 'ease-out' },
      { transform: 'scaleX(1)', offset: 0.36 },
      { transform: 'scaleX(1)', offset: 0.72, easing: 'ease-in' },
      { transform: 'scaleX(0)', offset: 0.86, easing: 'ease-out' },
      { transform: 'scaleX(1)' },
    ], { duration: TURN });
    const swap = (from, to) => [{ opacity: from }, { opacity: from, offset: 0.179 }, { opacity: to, offset: 0.18 }, { opacity: to, offset: 0.859 }, { opacity: from, offset: 0.86 }, { opacity: from }];
    animate(part('incident-eye'), swap(1, 0), { duration: TURN });
    animate(part('incident-alarm'), swap(0, 1), { duration: TURN });
    animate(part('incident-rays'), [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 700, delay: 470 });
    return;
  }

  const shackle = part('folder-shackle');
  if (shackle) {
    animate(shackle, [
      { transform: 'none' },
      { transform: 'translateY(-2.5px)', offset: 0.25, easing: EASE_BACK },
      { transform: 'translateY(-2.5px) rotate(40deg)', offset: 0.45 },
      { transform: 'translateY(-2.5px) rotate(40deg)', offset: 0.78 },
      { transform: 'none' },
    ], { duration: 1100, easing: EASE_IN_OUT });
    const glow = part('folder-glow');
    glow.style.transformBox = 'fill-box';
    glow.style.transformOrigin = 'center';
    animate(glow, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 0.6, offset: 0.4 }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 600, delay: 450, easing: EASE_OUT });
    return;
  }

  if (part('switch-knob-0')) {
    for (const i of [0, 1, 2]) {
      const timing = { duration: 1300 - i * 180, delay: i * 180 };
      animate(part(`switch-knob-${i}`), [
        { transform: 'none' },
        { transform: 'translateX(3.6px)', offset: 0.2, easing: EASE_BACK },
        { transform: 'translateX(3.6px)', offset: 0.82 },
        { transform: 'none' },
      ], { ...timing, easing: EASE_IN_OUT });
      animate(part(`switch-on-${i}`), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }], timing);
    }
    return;
  }

  if (part('net-packet-0')) {
    for (const i of [0, 1, 2]) {
      const packet = part(`net-packet-${i}`);
      const dx = Number(packet.dataset.dx);
      animate(packet, [
        { opacity: 1, transform: 'none' },
        { transform: 'translate(0, 5px)', offset: 0.4 },
        { transform: `translate(${dx}px, 5px)`, offset: 0.8 },
        { opacity: 1, transform: `translate(${dx}px, 8px)`, offset: 0.95 },
        { opacity: 0, transform: `translate(${dx}px, 8px)` },
      ], { duration: 750, delay: i * 120, easing: 'linear' });
      animate(part(`net-node-${i}`), [
        { fill: '#FFFFFF', transform: 'none' },
        { fill: '#7CF29A', transform: 'scale(1.2)', offset: 0.3 },
        { fill: '#7CF29A', transform: 'none', offset: 0.7 },
        { fill: '#FFFFFF' },
      ], { duration: 600, delay: 720 + i * 120 });
    }
    return;
  }

  if (isCarRide(artwork)) {
    fillCar(artwork);
    return;
  }

  const pickup = part('pickup');
  if (pickup) {
    animate(part('garage-door'), [
      { transform: 'none', easing: EASE_IN_OUT },
      { transform: 'scaleY(.06)', offset: 0.25 },
      { transform: 'scaleY(.06)', offset: 0.62, easing: EASE_IN_OUT },
      { transform: 'none', offset: 0.85 },
      { transform: 'none' },
    ], { duration: 1500 });
    animate(pickup, [
      { opacity: 0, transform: 'translateX(26px)' },
      { opacity: 1, transform: 'translateX(26px)', offset: 0.2 },
      { transform: 'translateX(26px)', offset: 0.28, easing: EASE_IN_OUT },
      { opacity: 1, transform: 'none', offset: 0.58 },
      { opacity: 1, transform: 'none' },
    ], { duration: 1500 });
    return;
  }

  const chart = part('chart');
  if (chart) {
    animate(chart, [{ strokeDasharray: 100, strokeDashoffset: 100 }, { strokeDasharray: 100, strokeDashoffset: 0 }], { duration: 520, easing: EASE_IN_OUT });
    animate(part('chart-dot'), [
      { opacity: 0, transform: 'scale(.4)' },
      { opacity: 1, transform: 'scale(1.25)', offset: 0.4 },
      { opacity: 1, transform: 'scale(1)', offset: 0.8 },
      { opacity: 0, transform: 'scale(1)' },
    ], { duration: 520, delay: 440, easing: EASE_OUT });
    return;
  }

  if (isUnloadingTruck(artwork)) {
    if (!isTruckUnloaded(artwork)) unloadTruck(artwork);
    return;
  }

  const wall = part('wall');
  if (wall) {
    const DRILL = 1150;
    animate(part('drill'), [
      { transform: 'none', easing: 'cubic-bezier(.4, 0, .2, 1)' },
      { transform: 'translate(-1.6px, .2px) rotate(-2deg)', offset: 0.14, easing: 'cubic-bezier(.2, 0, 0, 1.5)' },
      { transform: 'translateX(2.2px) rotate(.5deg)', offset: 0.24 },
      { transform: 'translate(1.9px, -.2px)', offset: 0.29 },
      { transform: 'translate(2.3px, .2px)', offset: 0.34 },
      { transform: 'translate(2px, -.2px)', offset: 0.39 },
      { transform: 'translate(2.4px, .1px)', offset: 0.44 },
      { transform: 'translate(2px, -.1px)', offset: 0.49 },
      { transform: 'translateX(2.3px)', offset: 0.54, easing: 'cubic-bezier(.4, 0, .2, 1)' },
      { transform: 'translateX(-.6px) rotate(-1deg)', offset: 0.72, easing: 'cubic-bezier(.3, 0, .3, 1.4)' },
      { transform: 'none', offset: 0.84 },
      { transform: 'none' },
    ], { duration: DRILL });
    animate(part('drill-spin'), [{ strokeDashoffset: 0 }, { strokeDashoffset: -2.4 }], { duration: 160, delay: 230, iterations: 4, easing: 'linear' });
    animate(wall, [
      { transform: 'none' },
      { transform: 'none', offset: 0.23 },
      { transform: 'translateX(.6px) rotate(.8deg)', offset: 0.28 },
      { transform: 'translateX(-.2px) rotate(-.3deg)', offset: 0.36 },
      { transform: 'translateX(.2px) rotate(.2deg)', offset: 0.45 },
      { transform: 'none', offset: 0.56 },
      { transform: 'none' },
    ], { duration: DRILL, easing: EASE_OUT });
    animate(part('drill-hole'), [
      { opacity: 0, transform: 'scale(.6)' },
      { opacity: 0, transform: 'scale(.6)', offset: 0.52 },
      { opacity: 1, transform: 'scale(1.12)', offset: 0.62, easing: 'cubic-bezier(.3, 0, .3, 1)' },
      { opacity: 1, transform: 'none', offset: 0.72 },
      { opacity: 1, transform: 'none', offset: 0.88 },
      { opacity: 0, transform: 'scale(.8)' },
    ], { duration: DRILL });
    for (let i = 0; i < 6; i += 1) {
      const speck = part(`drill-dust-${i}`);
      const dx = Number(speck.dataset.dx);
      const dy = Number(speck.dataset.dy);
      animate(speck, [
        { opacity: 0, transform: 'scale(.9)' },
        { opacity: 1, offset: 0.1 },
        { opacity: 0.85, transform: `translate(${dx}px, ${dy}px) scale(1.2)`, offset: 0.6 },
        { opacity: 0, transform: `translate(${dx * 1.1}px, ${dy + 4}px) scale(.9)` },
      ], { duration: 700, delay: 260 + i * 40, easing: 'cubic-bezier(.15, .7, .3, 1)' });
    }
    return;
  }

  if (isSandwich(artwork)) {
    makeSandwich(artwork);
    return;
  }

  if (isPot(artwork)) {
    cookPot(artwork);
    return;
  }

  for (const part of artwork.querySelectorAll('.category-art-part')) {
    const style = getComputedStyle(part);
    const preview = style.getPropertyValue('--art-preview').trim();
    const full = style.getPropertyValue('--art-full').trim();
    animate(part, [
      { transform: 'none', easing: EASE_OUT },
      { transform: preview, offset: 0.2, easing: EASE_IN_OUT },
      { transform: full, offset: 0.55, easing: EASE_OUT },
      { transform: full, offset: 0.72, easing: EASE_OUT },
      { transform: 'none' },
    ], { duration: 580 });
  }

  if (artwork.classList.contains('ti')) {
    for (const animation of artwork.getAnimations()) {
      if (animation.id === 'category-selection') animation.cancel();
    }
    animate(artwork, [{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.25)', offset: 0.45 }, { transform: 'none' }], {
      duration: 500, easing: EASE_OUT,
    });
  }
}
