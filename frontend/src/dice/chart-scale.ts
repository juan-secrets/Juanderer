import type { DistributionBar } from './labels';

const STEPS = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5];

// Gridlines of the chances axis: round steps from 0 to just above the highest bar, 4 at most
export function percentTicks(maxProbability: number): number[] {
  const step = STEPS.find((s) => maxProbability / s <= 4) ?? 0.5;
  const count = Math.max(1, Math.ceil(maxProbability / step - 1e-9));
  // Rounded, so 3 × 0.1 gives 0.3 and not 0.30000000000000004
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toFixed(4)));
}

// The bar holding a total, or -1
export function barIndexOf(distribution: DistributionBar[], total: number): number {
  return distribution.findIndex((bar) => bar.from <= total && total <= bar.to);
}

// Every how many bars a total is written under the axis, so at most `room` labels fit
export function labelEvery(bars: number, room: number): number {
  return Math.max(1, Math.ceil(bars / room));
}
