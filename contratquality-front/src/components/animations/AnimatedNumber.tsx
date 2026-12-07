"use client";

import React, { useEffect, useState } from "react";
import { animate } from "framer-motion";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  signed?: boolean;
  localeFormat?: boolean;
  className?: string;
}

export default function AnimatedNumber({
  value,
  decimals = 2,
  prefix = "",
  suffix = "",
  signed = false,
  localeFormat = false,
  className,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(display, value, {
      duration: 0.55,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const sign = signed && display > 0.00001 ? "+" : "";
  const formatted = localeFormat
    ? Math.round(display).toLocaleString("fr-FR")
    : display.toFixed(decimals);

  return (
    <span className={className}>
      {prefix}
      {sign}
      {formatted}
      {suffix}
    </span>
  );
}
