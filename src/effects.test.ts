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
import { resolveAction } from "./effects";
function duel(name: string) {
  const s = sample(name);
  s.units[0].star = 1;
  const u = team(s, false).members[0],
    v = team(s, true).members[0];
  v.mr = v.armor = 0;
  u.mp = u.max;
  const foes = [v];
  const at = (t: number) =>
    resolveAction({
      u,
      t,
      foes,
      alive: (side) => (side ? foes : [u]),
      rand: () => 0.99,
      label: (a) => a.name,
    });
  return { u, v, foes, at };
}
it("一星布隆基础护盾 385，生命加成不吃法强", () => {
  for (const ap of [1, 2]) {
    const { u, v, at } = duel("布隆");
    u.ap = ap;
    at(1).act(v);
    expect(u.shield).toBe(275 * ap + 110);
  }
});
it("凯南逐次减免固定值和法术项", () => {
  const { u, v, at } = duel("妮蔻");
  v.name = "凯南";
  v.star = 1;
  v.ap = 1;
  at(1).act(v);
  expect(u.skillDmg).toBe(3 * (74 - 13));
});
it("可酷伯八次治疗按最大生命值结算", () => {
  const { u, v, at } = duel("可酷伯");
  u.hp = 100;
  at(1).act(v);
  for (let t = 2; t <= 37; t++) at(t).pulse();
  expect(u.heal).toBe(8 * 42);
});
it("古拉加斯两项生命加成分别结算", () => {
  const { u, v, at } = duel("古拉加斯");
  u.hp = 200;
  at(1).act(v);
  at(5).pulse();
  at(9).act(v);
  expect(u.heal).toBe(79);
  expect(u.skillDmg).toBe(117);
});
it("艾希双倍法术倍率下强化攻速增加七成", () => {
  const { u, v, at } = duel("艾希");
  u.ap = 2;
  at(1).act(v);
  u.next = 10;
  at(10).act(v);
  expect(u.next).toBeCloseTo(10 + 4 / (1.7 * u.baseSpeed));
});
it("雷克顿按增血后的生命上限计算，生命项不乘物理倍率", () => {
  const { u, v, at } = duel("雷克顿");
  u.power = 2;
  at(1).act(v);
  expect(u.cap).toBe(1130);
  expect(u.skillDmg).toBe(290);
});
it("俄洛伊只打直线延长格，不命中侧格", () => {
  const { u, v, at, foes } = duel("俄洛伊");
  v.p = 25;
  foes.push({ ...v, p: 26 }, { ...v, p: 32 });
  at(1).act(v);
  expect(u.skillDmg).toBe(240);
  expect(foes[2].taken).toBe(0);
});
it("伊莉丝的蛛网会被前排拦截", () => {
  const { v, at, foes } = duel("伊莉丝");
  v.p = 25;
  foes.push({ ...v, p: 26, dmg: 999 });
  at(1).act(v);
  expect(v.stun).toBe(7);
  expect(foes[1].stun).toBe(0);
});
it("佐伊瞄准远处敌人，避开偏离路径的普攻目标", () => {
  const { v, at, foes } = duel("佐伊");
  foes.push({ ...v, p: 27 });
  at(1).act(v);
  expect(v.taken).toBe(0);
  expect(foes[1].taken).toBe(470);
});
it("阿卡丽形态独立且星级采用资料值", () => {
  for (const v of packs) {
    const s = {
      ...example,
      version: v.version,
      units: ["阿卡丽", "阿卡丽·Ⅱ"].map((name, p) => ({
        name,
        p,
        star: 3,
        items: [],
      })),
    };
    expect(
      team(s, false).members.map((u) => [u.skill, u.cap, u.max, u.ad]),
    ).toEqual([
      ["滑板少女", 8888, 45, 135],
      ["像多米诺被推翻", 8888, 50, 113],
    ]);
  }
});
it("满蓝可在攻击冷却中触发，周期被动不会主动施放", () => {
  const { u, at } = duel("妮蔻");
  u.next = 99;
  expect(at(2).ready()).toBe(true);
  expect(duel("凯南").at(1).ready()).toBe(false);
});
it("伊泽瑞尔的邻格伤害按混合加成折算", () => {
  const { u, at, v, foes } = duel("伊泽瑞尔");
  foes.push({ ...v, p: 32 });
  at(1).act(v);
  expect(v.taken).toBe(253);
  expect(foes[1].taken).toBe(83);
  expect(u.skillDmg).toBe(336);
});
it("阿木木仅控制最近四人", () => {
  const { u, at, v, foes } = duel("阿木木");
  foes.push(...[23, 25, 17, 55].map((p) => ({ ...v, p })));
  u.hp = 50;
  at(1).act(v);
  expect(foes.map((x) => x.stun)).toEqual([6, 6, 6, 6, 0]);
  expect(u.heal).toBe(450);
});
it("卡尔萨斯击杀后递减重施", () => {
  const { at, v, foes } = duel("卡尔萨斯");
  foes.push({ ...v, p: 32 });
  v.hp = 1;
  at(1).act(v);
  expect(foes[1].taken).toBe(308);
});
it("阿狸前两次施法分别释放六团和八团", () => {
  const { at, v, u } = duel("阿狸");
  at(1).act(v);
  expect(v.taken).toBe(162);
  u.mp = u.max;
  at(9).act(v);
  expect(v.taken).toBe(378);
});
it("蕾欧娜七次光束逐次降低魔抗", () => {
  const { at, v, u } = duel("蕾欧娜");
  v.mr = 50;
  at(1).act(v);
  expect(v.mr).toBe(22);
  expect(u.shield).toBe(625);
});
it("卡莎第三击发射三枚飞弹", () => {
  const { at, v, u } = duel("卡莎");
  u.mp = 0;
  u.hits = 2;
  at(1).act(v);
  expect(u.skillDmg).toBe(123);
});
it("辛德拉弹向后排装备更少的目标", () => {
  const { at, v, foes } = duel("辛德拉");
  foes.push({ ...v, p: 38 }, { ...v, p: 39, items: [] });
  at(1).act(v);
  expect(foes.map((o) => o.taken)).toEqual([365, 0, 115]);
});
