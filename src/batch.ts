import { run, type Plan } from "./model";
export function batch(s: Plan, n: number, progress: (i: number) => void) {
  const rows = s.units.map((u) => ({
    ...u,
    dmg: 0,
    taken: 0,
    heal: 0,
    life: 0,
    casts: 0,
    skillDmg: 0,
    shieldGiven: 0,
    absorbed: 0,
  }));
  let wins = 0,
    loss = 0,
    time = 0,
    left = 0;
  for (let i = 0; i < n; i++) {
    const r = run(s, (s.seed + Math.imul(i, 2654435761)) >>> 0, false);
    wins += +(r.winner === "蓝");
    loss += +(r.winner === "红");
    time += r.seconds;
    left += r.left;
    for (const u of r.units) {
      const row = rows.find((x) => x.p === u.id)!;
      for (const key of [
        "dmg",
        "taken",
        "heal",
        "life",
        "casts",
        "skillDmg",
        "shieldGiven",
        "absorbed",
      ] as const)
        row[key] += u[key] / n;
    }
    if (i % 20 === 0) progress(i);
  }
  return { wins, loss, n, time: time / n, left: left / n, rows };
}
export type Stats = ReturnType<typeof batch>;
