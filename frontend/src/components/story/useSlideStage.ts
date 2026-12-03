import { useEffect, useState } from "react";
import { useReducedMotion } from "motion/react";

/**
 * Drives stage-based hyperframe entrance choreography (`stage >= N`)
 * using a single integer state and a TIMING array.
 */
export function useSlideStage(delaysMs: number[]): number {
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState(() => (prefersReduced ? delaysMs.length : 0));

  useEffect(() => {
    if (prefersReduced) {
      setStage(delaysMs.length);
      return;
    }
    setStage(0);
    const timers = delaysMs.map((ms, idx) =>
      setTimeout(() => setStage(idx + 1), ms),
    );
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefersReduced]);

  return stage;
}
