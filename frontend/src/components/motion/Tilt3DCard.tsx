import { useRef, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { cn } from "@/lib/utils";

interface Tilt3DCardProps {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
  tapeColor?: string;
  tiltDeg?: number;
}

/**
 * Interactive 3D perspective tactile Y2K block with hard 2px border & offset shadow.
 */
export function Tilt3DCard({
  children,
  className,
  maxTilt = 5,
  tapeColor,
  tiltDeg = 0,
}: Tilt3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);

  const rotateX = useSpring(useTransform(py, [0, 1], [maxTilt, -maxTilt]), {
    stiffness: 260,
    damping: 26,
  });
  const rotateY = useSpring(useTransform(px, [0, 1], [-maxTilt, maxTilt]), {
    stiffness: 260,
    damping: 26,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    px.set((e.clientX - rect.left) / rect.width);
    py.set((e.clientY - rect.top) / rect.height);
  };

  const handleLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <div
      className="perspective-1200"
      style={tiltDeg ? { transform: `rotate(${tiltDeg}deg)` } : undefined}
    >
      <motion.div
        ref={cardRef}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        style={
          prefersReduced
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className={cn("y2k-box relative text-[#16141A]", className)}
      >
        {tapeColor && (
          <span
            aria-hidden="true"
            className="washi-tape pointer-events-none absolute -top-2.5 left-1/2 z-20 h-4 w-16 -translate-x-1/2 -rotate-1"
            style={{ backgroundColor: tapeColor }}
          />
        )}
        {children}
      </motion.div>
    </div>
  );
}
