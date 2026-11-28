"use client";

import React, { useEffect, useRef } from "react";

interface OpticalNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hueType: 0 | 1 | 2; // 0 = cobalt, 1 = cyan, 2 = emerald
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

export default function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbPrimaryRef = useRef<HTMLDivElement | null>(null);
  const orbSecondaryRef = useRef<HTMLDivElement | null>(null);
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
      const count = Math.max(28, Math.min(58, Math.floor(area / 32000)));
      nodes = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        radius: 1.4 + Math.random() * 1.8,
        hueType: (idx % 3) as 0 | 1 | 2,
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

    const handleClick = (e: MouseEvent) => {
      if (prefersReducedMotion) return;
      ripples.push({
        x: e.clientX,
        y: e.clientY,
        r: 6,
        maxR: 165,
        alpha: 0.34,
      });
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mouseleave", handleMouseLeave, { passive: true });
    window.addEventListener("mousedown", handleClick, { passive: true });

    let rafId = 0;
    let tick = 0;

    const getNodeColor = (hueType: 0 | 1 | 2, alpha: number) => {
      if (hueType === 0) return `rgba(37, 99, 235, ${alpha})`; // Cobalt
      if (hueType === 1) return `rgba(14, 165, 233, ${alpha})`; // Sky Cyan
      return `rgba(16, 185, 129, ${alpha})`; // Emerald
    };

    const render = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(render);
        return;
      }

      tick += 0.016;

      // Smooth cursor interpolation
      mouse.smoothX += (mouse.x - mouse.smoothX) * 0.08;
      mouse.smoothY += (mouse.y - mouse.smoothY) * 0.08;

      const offsetX = (mouse.smoothX / Math.max(1, width) - 0.5) * 44;
      const offsetY = (mouse.smoothY / Math.max(1, height) - 0.5) * 44;

      if (orbPrimaryRef.current) {
        orbPrimaryRef.current.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
      }
      if (orbSecondaryRef.current) {
        orbSecondaryRef.current.style.transform = `translate3d(${-offsetX * 0.85}px, ${-offsetY * 0.85}px, 0)`;
      }
      if (cursorGlowRef.current) {
        cursorGlowRef.current.style.transform = `translate3d(${mouse.smoothX - 260}px, ${mouse.smoothY - 260}px, 0)`;
        cursorGlowRef.current.style.opacity = mouse.active ? "1" : "0.35";
      }

      ctx.clearRect(0, 0, width, height);

      const linkDist = 148;
      const cursorDist = 195;

      // Update & draw nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!prefersReducedMotion) {
          n.x += n.vx;
          n.y += n.vy;

          // Gentle wrap around edges
          if (n.x < -20) n.x = width + 20;
          if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height + 20;
          if (n.y > height + 20) n.y = -20;

          // Subtle magnetic pull/swirl near cursor
          if (mouse.active) {
            const dx = mouse.smoothX - n.x;
            const dy = mouse.smoothY - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 28 && dist < cursorDist) {
              const force = (1 - dist / cursorDist) * 0.014;
              n.x += dx * force;
              n.y += dy * force;
            }
          }
        }
      }

      // Draw fiber connections between nearby nodes
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < linkDist * linkDist) {
            const dist = Math.sqrt(distSq);
            const alpha = (1 - dist / linkDist) * 0.14;
            ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();

            // Traveling optical data pulse on every 9th pair
            if (!prefersReducedMotion && (i + j) % 9 === 0) {
              const t = ((tick * 0.45 + i * 0.17) % 1 + 1) % 1;
              const px = a.x + dx * t;
              const py = a.y + dy * t;
              ctx.fillStyle = `rgba(16, 185, 129, ${(1 - dist / linkDist) * 0.45})`;
              ctx.beginPath();
              ctx.arc(px, py, 1.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Interactive cursor tether lines
        if (mouse.active) {
          const mdx = mouse.smoothX - a.x;
          const mdy = mouse.smoothY - a.y;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < cursorDist) {
            const mAlpha = (1 - mDist / cursorDist) * 0.26;
            ctx.strokeStyle =
              a.hueType === 2
                ? `rgba(16, 185, 129, ${mAlpha})`
                : `rgba(37, 99, 235, ${mAlpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.smoothX, mouse.smoothY);
            ctx.stroke();
          }
        }
      }

      // Draw optical nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const pulse = 0.28 + 0.14 * Math.sin(tick * 2.1 + n.phase);
        ctx.fillStyle = getNodeColor(n.hueType, pulse);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw click ripples
      for (let rIdx = ripples.length - 1; rIdx >= 0; rIdx--) {
        const rp = ripples[rIdx];
        rp.r += 3.6;
        rp.alpha *= 0.95;
        if (rp.alpha < 0.01 || rp.r > rp.maxR) {
          ripples.splice(rIdx, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(37, 99, 235, ${rp.alpha})`;
        ctx.lineWidth = 1.4;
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
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[#f1f5fb]"
    >
      {/* Ambient Parallax Aurora Orbs */}
      <div
        ref={orbPrimaryRef}
        className="absolute -top-[22vw] -left-[12vw] w-[62vw] h-[62vw] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(37, 99, 235, 0.11) 0%, rgba(14, 165, 233, 0.05) 42%, transparent 70%)",
        }}
      />
      <div
        ref={orbSecondaryRef}
        className="absolute -bottom-[24vw] -right-[12vw] w-[58vw] h-[58vw] rounded-full will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(16, 185, 129, 0.095) 0%, rgba(59, 130, 246, 0.045) 45%, transparent 70%)",
        }}
      />

      {/* Cursor-following soft spotlight */}
      <div
        ref={cursorGlowRef}
        className="absolute top-0 left-0 w-[520px] h-[520px] rounded-full transition-opacity duration-500 will-change-transform"
        style={{
          background:
            "radial-gradient(circle, rgba(37, 99, 235, 0.09) 0%, rgba(16, 185, 129, 0.045) 38%, transparent 68%)",
        }}
      />

      {/* Interactive FTTH Optical Network Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
