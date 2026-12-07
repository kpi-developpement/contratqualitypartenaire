"use client";

import React, { useEffect, useRef } from "react";

interface OpticalNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hueType: 0 | 1 | 2 | 3; // 0 = cobalt, 1 = cyan, 2 = emerald, 3 = indigo
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

export default function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbPrimaryRef = useRef<HTMLDivElement | null>(null);
  const orbSecondaryRef = useRef<HTMLDivElement | null>(null);
  const orbTertiaryRef = useRef<HTMLDivElement | null>(null);
  const cursorGlowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const mouse = {
      x: width * 0.5,
      y: height * 0.35,
      smoothX: width * 0.5,
      smoothY: height * 0.35,
      active: false,
    };

    let nodes: OpticalNode[] = [];
    const ripples: Ripple[] = [];

    const createNodes = () => {
      const area = width * height;
      const count = Math.max(34, Math.min(68, Math.floor(area / 28000)));
      nodes = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.48,
        vy: (Math.random() - 0.5) * 0.48,
        radius: 1.5 + Math.random() * 2.1,
        hueType: (idx % 4) as 0 | 1 | 2 | 3,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createNodes();
    };

    resize();

    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    const ripplePalette = ["37, 99, 235", "14, 165, 233", "16, 185, 129", "79, 70, 229"];
    let rippleIdx = 0;

    const handleClick = (e: MouseEvent) => {
      if (prefersReducedMotion) return;
      const color = ripplePalette[rippleIdx++ % ripplePalette.length];
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        r: 8,
        maxR: 190,
        alpha: 0.4,
        color,
      });
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mouseleave", handleMouseLeave, { passive: true });
    window.addEventListener("mousedown", handleClick, { passive: true });

    let rafId = 0;
    let tick = 0;

    const getNodeColor = (hueType: 0 | 1 | 2 | 3, alpha: number) => {
      if (hueType === 0) return `rgba(37, 99, 235, ${alpha})`; // Cobalt
      if (hueType === 1) return `rgba(14, 165, 233, ${alpha})`; // Cyan
      if (hueType === 2) return `rgba(16, 185, 129, ${alpha})`; // Emerald
      return `rgba(79, 70, 229, ${alpha})`; // Royal Indigo
    };

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }

      tick += 0.016;
      mouse.smoothX += (mouse.x - mouse.smoothX) * 0.085;
      mouse.smoothY += (mouse.y - mouse.smoothY) * 0.085;

      const offsetX = (mouse.smoothX / Math.max(1, width) - 0.5) * 56;
      const offsetY = (mouse.smoothY / Math.max(1, height) - 0.5) * 56;

      if (orbPrimaryRef.current) {
        orbPrimaryRef.current.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
      }
      if (orbSecondaryRef.current) {
        orbSecondaryRef.current.style.transform = `translate3d(${-offsetX * 0.9}px, ${-offsetY * 0.9}px, 0)`;
      }
      if (orbTertiaryRef.current) {
        orbTertiaryRef.current.style.transform = `translate3d(${offsetX * 0.6}px, ${-offsetY * 0.65}px, 0)`;
      }
      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.transform = `translate3d(${mouse.smoothX - 280}px, ${mouse.smoothY - 280}px, 0)`;
        cursorGlowRef.current.style.opacity = mouse.active ? "1" : "0.35";
      }

      ctx.clearRect(0, 0, width, height);

      const linkDist = 158;
      const cursorDist = 215;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!prefersReducedMotion) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < -20) n.x = width + 20;
          if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height + 20;
          if (n.y > height + 20) n.y = -20;

          if (mouse.active) {
            const dx = mouse.smoothX - n.x;
            const dy = mouse.smoothY - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 34 && dist < cursorDist) {
              const force = (1 - dist / cursorDist) * 0.017;
              n.x += dx * force;
              n.y += dy * force;
            }
          }
        }
      }

      ctx.lineWidth = 1.05;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < linkDist * linkDist) {
            const dist = Math.sqrt(distSq);
            const alpha = (1 - dist / linkDist) * 0.16;
            ctx.strokeStyle = getNodeColor(a.hueType, alpha);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();

            if (!prefersReducedMotion && (i + j) % 7 === 0) {
              const t = ((tick * 0.5 + i * 0.19) % 1 + 1) % 1;
              const px = a.x + dx * t;
              const py = a.y + dy * t;
              ctx.fillStyle = getNodeColor(b.hueType, (1 - dist / linkDist) * 0.58);
              ctx.beginPath();
              ctx.arc(px, py, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        if (mouse.active) {
          const mdx = mouse.smoothX - a.x;
          const mdy = mouse.smoothY - a.y;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < cursorDist) {
            const mAlpha = (1 - mDist / cursorDist) * 0.34;
            ctx.strokeStyle = getNodeColor(a.hueType, mAlpha);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.smoothX, mouse.smoothY);
            ctx.stroke();
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const nearCursor = mouse.active && Math.hypot(mouse.smoothX - n.x, mouse.smoothY - n.y) < 160;
        const pulse = (nearCursor ? 0.55 : 0.32) + 0.16 * Math.sin(tick * 2.3 + n.phase);
        const r = nearCursor ? n.radius * 1.45 : n.radius;
        ctx.fillStyle = getNodeColor(n.hueType, pulse);
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let rIdx = ripples.length - 1; rIdx >= 0; rIdx--) {
        const rp = ripples[rIdx];
        rp.r += 4.2;
        rp.alpha *= 0.945;
        if (rp.alpha < 0.01 || rp.r > rp.maxR) {
          ripples.splice(rIdx, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      window.removeEventListener("mousedown", handleClick);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#eef3fb]"
    >
      {/* Multi-layered Luminous Aurora Orbs */}
      <div
        ref={orbPrimaryRef}
        className="absolute -top-[22vw] -left-[12vw] w-[62vw] h-[62vw] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(37, 99, 235, 0.14) 0%, rgba(14, 165, 233, 0.07) 42%, transparent 72%)",
        }}
      />
      <div
        ref={orbSecondaryRef}
        className="absolute -bottom-[24vw] -right-[10vw] w-[58vw] h-[58vw] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(16, 185, 129, 0.12) 0%, rgba(13, 148, 136, 0.06) 45%, transparent 72%)",
        }}
      />
      <div
        ref={orbTertiaryRef}
        className="absolute top-[25vh] right-[12vw] w-[38vw] h-[38vw] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(79, 70, 229, 0.09) 0%, rgba(56, 189, 248, 0.04) 50%, transparent 72%)",
        }}
      />

      {/* Cursor-following prismatic spotlight */}
      <div
        ref={cursorGlowRef}
        className="absolute top-0 left-0 w-[560px] h-[560px] rounded-full transition-opacity duration-500 will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(37, 99, 235, 0.12) 0%, rgba(14, 165, 233, 0.065) 35%, rgba(16, 185, 129, 0.04) 58%, transparent 74%)",
        }}
      />

      {/* Interactive Optical Network Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
