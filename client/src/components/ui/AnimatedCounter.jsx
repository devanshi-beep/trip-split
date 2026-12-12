import React, { useEffect, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

/**
 * Lightweight animated number counter respecting prefers-reduced-motion.
 */
export function AnimatedCounter({ value = 0, formatter = (n) => String(Math.round(n)), duration = 0.7 }) {
  const shouldReduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayValue(value);
      return undefined;
    }

    const controls = animate(displayValue, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayValue(Math.round(latest)),
    });

    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, shouldReduceMotion]);

  return <>{formatter(displayValue)}</>;
}
