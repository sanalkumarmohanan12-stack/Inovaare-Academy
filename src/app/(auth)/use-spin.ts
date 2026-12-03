"use client";

import { useEffect, useRef } from "react";

const DEGREES_PER_PIXEL = 0.7;
const MAX_TIP = 60;
/** A slightly loose spring, so the object overshoots a little as it settles. */
const STIFFNESS = 38;
const DAMPING = 8.5;

/**
 * Lets people turn an element by dragging, flicking or clicking. It always settles facing forward.
 * Put `targetRef` on the element that turns and `handlers` on the button that controls it.
 */
export function useSpin<T extends HTMLElement>() {
  const targetRef = useRef<T>(null);
  const frame = useRef(0);
  // Angles in degrees, speeds in degrees per second. `goal` is always a whole number of turns.
  const spin = useRef({ x: 0, y: 0, vx: 0, vy: 0, goal: 0 });
  const drag = useRef<{ x: number; y: number; time: number; moved: boolean } | null>(null);
  const wasDragged = useRef(false);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function draw() {
    const { x, y } = spin.current;
    targetRef.current?.style.setProperty("transform", `rotateX(${x}deg) rotateY(${y}deg)`);
  }

  function settle() {
    cancelAnimationFrame(frame.current);
    const s = spin.current;
    const finish = () => {
      Object.assign(s, { x: 0, y: 0, vx: 0, vy: 0, goal: 0 });
      draw();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();

    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      s.vx += (-s.x * STIFFNESS - s.vx * DAMPING) * dt;
      s.vy += ((s.goal - s.y) * STIFFNESS - s.vy * DAMPING) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const remaining = Math.abs(s.x) + Math.abs(s.goal - s.y);
      if (remaining < 0.05 && Math.abs(s.vx) + Math.abs(s.vy) < 0.5) return finish();
      draw();
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function release() {
    if (!drag.current) return;
    const { moved, time } = drag.current;
    drag.current = null;
    wasDragged.current = moved;
    const s = spin.current;
    // Holding still before letting go means it was placed, not flicked.
    if (performance.now() - time > 80) s.vx = s.vy = 0;
    s.goal = Math.round((s.y + s.vy * 0.25) / 360) * 360;
    settle();
  }

  const handlers = {
    onPointerDown(event: React.PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      cancelAnimationFrame(frame.current);
      spin.current.vx = spin.current.vy = 0;
      drag.current = {
        x: event.clientX,
        y: event.clientY,
        time: performance.now(),
        moved: false,
      };
    },
    onPointerMove(event: React.PointerEvent<HTMLElement>) {
      const d = drag.current;
      if (!d) return;
      const dx = event.clientX - d.x;
      const dy = event.clientY - d.y;
      // Ignore the small wobble of an ordinary click.
      if (!d.moved && Math.hypot(dx, dy) < 4) return;

      const s = spin.current;
      const now = performance.now();
      const seconds = Math.max((now - d.time) / 1000, 1 / 120);
      const x = Math.max(-MAX_TIP, Math.min(MAX_TIP, s.x - dy * DEGREES_PER_PIXEL));
      const y = s.y + dx * DEGREES_PER_PIXEL;
      s.vx = (x - s.x) / seconds;
      s.vy = (y - s.y) / seconds;
      s.x = x;
      s.y = y;
      drag.current = { x: event.clientX, y: event.clientY, time: now, moved: true };
      draw();
    },
    onPointerUp: release,
    onPointerCancel: release,
    /** Also runs for Enter and Space. */
    onClick() {
      const dragged = wasDragged.current;
      wasDragged.current = false;
      if (dragged) return;
      spin.current.goal += 360;
      settle();
    },
  };

  return { targetRef, handlers };
}
