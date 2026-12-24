import { it, expect } from "vitest";
import { example, run, team, validate, gaps, packs, type Unit } from "./model";
import { empty, spells } from "./profiles";
import { batch } from "./batch";
function sample(
  name: string,
  items: string[] = [],
  estimate?: Unit["estimate"],
) {
  return {
    ...example,
    units: [
      { p: 24, name, items, star: 3, estimate },
      {
        p: 31,
        name: "瑟提",
        star: 3,
        items: ["狂徒铠甲", "巨人腰带", "巨人腰带"],
      },
    ],
  };
}
it.each(spells)("%s 在两个版本中实际触发技能或周期效果", (name) => {
  for (const v of packs) {
    const s = { ...sample(name), version: v.version };
    const r = run(s),
      u = r.units[0];
    expect(u.casts).toBeGreaterThan(0);
    expect(u.skillDmg + u.heal + u.shieldGiven).toBeGreaterThan(0);
    expect(r.units).toEqual(run(s, s.seed, false).units);
  }
});
it("水银拦截控制且不拦截伤害", () => {
  const s = sample("伊莉丝");
  s.units[1].items = ["水银"];
  const r = run(s);
  expect(r.frames.some((f) => f.events.some((e) => e.includes("免控")))).toBe(
    true,
  );
  expect(r.units[0].skillDmg).toBeGreaterThan(0);
});
it("护盾快照独立，吸收与生命损失分开统计", () => {
  const r = run(sample("布隆"));
  const f = r.frames.find((x) => x.units[0].shield > 0)!;
  expect(f.units[0].shields.reduce((x, y) => x + y.value, 0)).toBe(
    f.units[0].shield,
  );
  expect(r.units[0].absorbed).toBeGreaterThan(0);
  expect(r.units[0].taken).toBe(r.units[1].dmg);
});
it("手填估算替换原模型并传入批量计算", () => {
  const s = sample("凯南", [], { ...empty, magic: 350, hits: 2, stun: 1 });
  expect(validate(s)).toBe(s);
  expect(gaps(s).manual).toEqual(["凯南"]);
  expect(gaps(s).missing).toEqual(["瑟提"]);
  const r = run(s);
  expect(r.units[0].max).toBe(100);
  expect(r.units[0].skillDmg).toBeGreaterThan(0);
  expect(batch(s, 1, () => {}).rows[0].skillDmg).toBe(r.units[0].skillDmg);
  expect(() =>
    validate(sample("凯南", [], { ...empty, physical: 1, hits: 9999 })),
  ).toThrow();
});
it("装备增益只影响携带者，未实现被动有缺口提示", () => {
  const s = sample("妮蔻", ["朔极之矛", "蓝霸符", "大天使之杖"]);
  const u = team(s, false).members[0];
  expect(u.manaHit).toBe(5);
  expect(u.mp).toBe(10 + team(sample("妮蔻"), false).members[0].mp);
  expect(run(s).units[0].ap).toBeGreaterThan(u.ap);
  expect(gaps(sample("莉莉娅", ["夜之锋刃"])).items).toContain("夜之锋刃");
});
