"use client";

export default function InteractiveBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none bg-[#f4f6f9]"
    >
      {/* Subtle architectural top luminance wash — clean depth without visual noise */}
      <div
        className="absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(15, 23, 42, 0.045) 0%, rgba(37, 99, 235, 0.03) 42%, transparent 80%)",
        }}
      />
      <div
        className="absolute bottom-0 right-0 w-[45vw] h-[45vw]"
        style={{
          background:
            "radial-gradient(circle at 100% 100%, rgba(16, 185, 129, 0.035) 0%, transparent 65%)",
        }}
      />
    </div>
  );
}
