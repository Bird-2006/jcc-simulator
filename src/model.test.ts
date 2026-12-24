import { it, expect } from "vitest";
import {
  team,
  run,
  validate,
  example,
  dist,
  cells,
  packs,
  interval,
} from "./model";
import { batch } from "./batch";
it("两个版本的基础数据有效", () => {
  for (const v of packs) {
    expect(v.heroes.length).toBe(93);
    expect(v.items.length).toBe(44);
    for (const h of v.heroes)
      expect(h.hp > 0 && h.range > 0 && h.as > 0 && h.tags.length > 0).toBe(
        true,
      );
    expect(run({ ...example, version: v.version }).seconds).toBeGreaterThan(0);
  }
});
it("六边形及中心镜像距离", () => {
  expect(cells.filter((p) => dist(24, p) === 1)).toHaveLength(6);
  for (const p of cells)
    for (const q of cells) expect(dist(p, q)).toBe(dist(55 - p, 55 - q));
});
it("防止无效存档覆盖", () => {
  for (const p of [-1, 56, 5, 2.5])
    expect(() =>
      validate({
        ...example,
        units: [{ ...example.units[0], p }, example.units[1]],
      }),
    ).toThrow();
  expect(() => validate({ ...example, version: "xx" })).toThrow();
});
it("星级与装备、同名去重", () => {
  const a = team(
    { ...example, units: [...example.units, { ...example.units[1], p: 48 }] },
    true,
  );
  expect(a.members[0].cap).toBe(a.members[0].hp);
  expect(a.tags.find((t) => t.name === "法师")?.level).toBe(1);
  expect(a.members.find((u) => u.name === "吉格斯")?.ap).toBeCloseTo(1.35);
  const u = example.units[6];
  const b = team({ ...example, units: [u, { ...u, p: 52 }] }, true);
  expect(b.tags.find((t) => t.name === "法师")?.level).toBe(0);
  expect(
    team({ ...example, units: [{ ...u, items: ["巨人腰带"], star: 1 }] }, true)
      .members[0].hp,
  ).toBe(packs[0].heroes.find((h) => h.name === u.name)!.hp + 150);
});
it("同种子可重放，回放与快速路径一致", () => {
  const a = run(example);
  expect(a).toEqual(run({ ...example, units: [...example.units].reverse() }));
  expect(a.units).toEqual(run(example, example.seed, false).units);
  expect(a.frames.at(-1)?.t).toBe(a.seconds * 4);
  for (const f of a.frames) {
    const living = f.units.filter((u) => u.hp);
    expect(new Set(living.map((u) => u.p)).size).toBe(living.length);
    expect(f.units.every((u) => u.hp >= 0 && u.hp <= u.cap)).toBe(true);
  }
  expect(a.frames.some((f) => f.events.some((e) => e.includes("护盾")))).toBe(
    true,
  );
});
it("一千局统计有限，重复样本一致", () => {
  const r = batch(example, 1000, () => {});
  expect(r.wins + r.loss).toBeLessThanOrEqual(1000);
  expect(r.rows.every((u) => Number.isFinite(u.dmg))).toBe(true);
  expect(interval(500, 1000)[0]).toBeCloseTo(0.469, 3);
  expect(batch(example, 10, () => {})).toEqual(batch(example, 10, () => {}));
  console.log(r.wins, r.loss, r.time);
});

import { check } from "./check";
it("偏差检查拒绝空样本，计算可重复", () => {
  expect(() => check([])).toThrow();
  const sample = { plan: example, winner: "蓝" as const, seconds: 25 };
  const result = check([sample]);
  expect(result.n).toBe(1);
  expect(result.brier).toBeLessThanOrEqual(1);
  expect(result.error).toBeCloseTo(
    Math.abs(batch(example, 100, () => {}).time - 25),
  );
});
it("两版所有棋子和装备均能输出有限值", () => {
  for (const v of packs)
    for (const [i, h] of v.heroes.entries()) {
      const r = run(
        {
          version: v.version,
          seed: 42,
          units: [
            {
              name: h.name,
              p: 30,
              star: (i % 3) + 1,
              items: [v.items[i % v.items.length].name],
            },
            example.units[0],
          ],
        },
        42,
        false,
      );
      for (const u of r.units)
        expect(
          [u.hp, u.dmg, u.life, u.heal, u.taken].every(Number.isFinite),
        ).toBe(true);
    }
});
it("回放特效的目标和累计伤害与结算一致", () => {
  const r = run(example);
  const cues = r.frames.flatMap((f) => f.cues);
  expect(
    cues.every((c) => cells.includes(c.from) && cells.includes(c.to)),
  ).toBe(true);
  expect(
    cues
      .filter((c) => c.kind === "spell" || c.kind === "hit")
      .reduce((n, c) => n + c.amount, 0),
  ).toBe(r.units.reduce((n, u) => n + u.dmg, 0));
  expect(cues.some((c) => c.kind === "shield")).toBe(true);
  expect(cues.some((c) => c.kind === "death")).toBe(true);
});
