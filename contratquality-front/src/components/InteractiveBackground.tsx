"use client";

import { useEffect } from "react";

export default function InteractiveBackground() {
  useEffect(() => {
    let animationFrameId: number;
    const updateMousePosition = (ev: MouseEvent) => {
      animationFrameId = requestAnimationFrame(() => {
        const x = (ev.clientX / window.innerWidth - 0.5) * 48;
        const y = (ev.clientY / window.innerHeight - 0.5) * 48;
        document.documentElement.style.setProperty("--mouse-x", `${x}px`);
        document.documentElement.style.setProperty("--mouse-y", `${y}px`);
      });
    };
    window.addEventListener("mousemove", updateMousePosition, { passive: true });
    return () => {
      window.removeEventListener("mousemove", updateMousePosition);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-[#f6f8fc]">
      {/* Halo ambiant haut-gauche & haut-droite (GPU accelerated, sans filtre blur coûteux) */}
      <div
        className="absolute -top-[25vw] -left-[15vw] w-[65vw] h-[65vw] bg-[radial-gradient(circle,rgba(37,99,235,0.07)_0%,transparent_65%)] will-change-transform"
        style={{ transform: "translate3d(var(--mouse-x, 0), var(--mouse-y, 0), 0)" }}
      />
      <div
        className="absolute -top-[20vw] -right-[15vw] w-[55vw] h-[55vw] bg-[radial-gradient(circle,rgba(124,58,237,0.06)_0%,transparent_65%)] will-change-transform"
        style={{ transform: "translate3d(calc(var(--mouse-x, 0) * -1), calc(var(--mouse-y, 0) * -1), 0)" }}
      />

      {/* Grille architecturale subtile */}
      <div
        className="absolute inset-0 opacity-[0.4]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(226,232,240,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,232,240,0.55) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage: "radial-gradient(ellipse 85% 65% at 50% 15%, #000 35%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 85% 65% at 50% 15%, #000 35%, transparent 100%)",
        }}
      />
    </div>
  );
}
