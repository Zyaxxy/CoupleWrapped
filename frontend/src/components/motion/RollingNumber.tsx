import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

interface RollingNumberProps {
  value: number;
  delay?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function RollingDigit({
  digit,
  index,
  active,
  totalDigits,
}: {
  digit: number;
  index: number;
  active: boolean;
  totalDigits: number;
}) {
  const stepDelay = Math.round((index / Math.max(1, totalDigits)) * 200);
  const translateY = active ? -digit * 10 : 0;

  return (
    <span className="relative inline-block h-[1.08em] overflow-hidden align-bottom leading-[1.08em]">
      <span
        className="flex flex-col will-change-transform"
        style={{
          transform: `translateY(${translateY}%)`,
          transitionProperty: "transform",
          transitionDuration: "650ms",
          transitionDelay: `${stepDelay}ms`,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {DIGITS.map((d) => (
          <span key={d} className="block h-[1.08em] leading-[1.08em]">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export function RollingNumber({
  value,
  delay = 140,
  prefix = "",
  suffix = "",
  className = "",
}: RollingNumberProps) {
  const prefersReduced = useReducedMotion();
  const [active, setActive] = useState(Boolean(prefersReduced));

  useEffect(() => {
    if (prefersReduced) {
      setActive(true);
      return;
    }
    setActive(false);
    const timer = setTimeout(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setActive(true));
      });
    }, Math.max(50, delay));
    return () => clearTimeout(timer);
  }, [value, delay, prefersReduced]);

  const formatted = Math.round(value).toLocaleString("en-US");

  if (prefersReduced) {
    return (
      <span className={`font-mono-nums inline-flex items-baseline ${className}`}>
        {prefix}
        {formatted}
        {suffix}
      </span>
    );
  }

  const chars = formatted.split("");

  return (
    <span className={`font-mono-nums inline-flex items-baseline ${className}`}>
      {prefix}
      {chars.map((ch, idx) => {
        const num = Number(ch);
        if (!Number.isNaN(num) && ch >= "0" && ch <= "9") {
          return (
            <RollingDigit
              key={`${idx}-${chars.length}`}
              digit={num}
              index={idx}
              active={active}
              totalDigits={chars.length}
            />
          );
        }
        return (
          <span key={`sep-${idx}`} className="inline-block">
            {ch}
          </span>
        );
      })}
      {suffix}
    </span>
  );
}
