import { batch } from "./batch";
import { validate, type Plan } from "./model";
export type Observation = {
  plan: Plan;
  winner: "蓝" | "红" | "平";
  seconds: number;
};
export function check(samples: Observation[]) {
  if (!Array.isArray(samples) || !samples.length || samples.length > 100)
    throw Error();
  let brier = 0,
    error = 0;
  for (const { plan, winner, seconds } of samples) {
    validate(plan);
    if (
      !["蓝", "红", "平"].includes(winner) ||
      !Number.isFinite(seconds) ||
      seconds <= 0 ||
      !plan.units.some((u) => u.p >= 28) ||
      !plan.units.some((u) => u.p < 28)
    )
      throw Error();
    const r = batch(plan, 100, () => {});
    brier += (r.wins / 100 - Number(winner === "蓝")) ** 2;
    error += Math.abs(r.time - seconds);
  }
  return {
    n: samples.length,
    brier: brier / samples.length,
    error: error / samples.length,
  };
}
