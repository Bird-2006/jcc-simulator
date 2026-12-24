import { validEstimate, spells, passiveItems, type Estimate } from "./profiles";
export { spells } from "./profiles";
import { resolveAction } from "./effects";
import current from "./19.19.4.json";
import previous from "./19.19.3.json";
export const packs = [current, previous];
export type Unit = {
  name: string;
  p: number;
  star: number;
  items: string[];
  estimate?: Estimate;
};
export type Plan = { version: string; seed: number; units: Unit[] };
export const example: Plan = {
  version: current.version,
  seed: 2026,
  units: [
    "纳尔",
    "佐伊",
    "凯南",
    "莉莉娅",
    "塔里克",
    "伊莉丝",
    "吉格斯",
    "拉克丝",
  ].map((name, i) => ({
    name,
    p: [2, 5, 23, 25, 30, 32, 50, 53][i],
    star: 2,
    items: [["反曲之弓"], [], [], [], ["巨人腰带"], [], ["无用大棒"], []][i],
  })),
};
export const pack = (s: Plan) => packs.find((v) => v.version === s.version)!;
export const blue = (p: number) => p >= 28;
export function validate(s: Plan) {
  const v = pack(s);
  if (
    !v ||
    !Number.isInteger(s.seed) ||
    s.seed < 0 ||
    s.seed > 4294967295 ||
    !Array.isArray(s.units) ||
    s.units.length > 56 ||
    new Set(s.units.map((u) => u.p)).size !== s.units.length ||
    s.units.some(
      (u) =>
        !Number.isInteger(u.p) ||
        u.p < 0 ||
        u.p >= 56 ||
        ![1, 2, 3].includes(u.star) ||
        !v.heroes.some((h) => h.name === u.name) ||
        (u.estimate !== undefined && !validEstimate(u.estimate)) ||
        !Array.isArray(u.items) ||
        u.items.length > 3 ||
        u.items.some((i) => !v.items.some((e) => e.name === i)),
    )
  )
    throw Error("阵容格式、版本、坐标或装备无效");
  return s;
}
export const supported = ["法师", "护卫", "天才", "舞者"];
export function team(s: Plan, side: boolean) {
  const v = pack(s),
    units = s.units.filter((u) => blue(u.p) === side);
  const heroes = units.map((u) => v.heroes.find((h) => h.name === u.name)!);
  const tags = [...new Set([...new Set(heroes)].flatMap((h) => h.tags))]
    .map((name) => {
      const n = new Set(heroes.filter((h) => h.tags.includes(name))).size;
      const levels = v.traits.find((t) => t.name === name)?.levels || [];
      return {
        name,
        n,
        level: levels.filter((k) => k <= n).length,
        threshold: levels.find((k) => k > n),
      };
    })
    .sort((a, b) => b.level - a.level || b.n - a.n);
  const tier = (name: string) => tags.find((t) => t.name === name)?.level || 0;
  const members = units.map((u, i) => {
    const h = { ...heroes[i], ...heroes[i].stars[u.star - 1] },
      has = (n: string) => h.tags.includes(n);
    const sum = (k: string) =>
      u.items.reduce(
        (a, n) =>
          a +
          ((
            v.items.find((e) => e.name === n)!.stats as Partial<
              Record<string, number>
            >
          )[k] || 0),
        0,
      );
    const mage = tier("法师"),
      guard = tier("护卫"),
      dance = has("舞者") ? tier("舞者") : 0;
    const count = (name: string) => u.items.filter((x) => x === name).length;
    const hp = Math.round(
      (h.hp + sum("生命上限")) * (1 + 0.18 * count("狂徒铠甲")),
    );
    return {
      ...h,
      skill: u.estimate ? "自定义" : h.skill,
      name: u.name,
      p: u.p,
      star: u.star,
      items: u.items,
      estimate: u.estimate,
      side,
      critSkill: count("无尽之刃") + count("珠光护手"),
      manaHit: 5 * count("朔极之矛"),
      baseSpeed: h.as,
      speedTick: h.as * (0.07 * count("鬼索的狂暴之刃") + 0.03 * count("水银")),
      apTick: 0.2 * count("大天使之杖"),
      apFactor: 1 + 0.15 * count("班克斯的魔法帽"),
      gun: 0.2 * count("海克斯科技枪刃"),
      immune: count("水银") ? 72 : 0,
      max: u.estimate && !h.max ? 100 : h.max,
      mp: Math.min(
        u.estimate && !h.max ? 100 : h.max,
        h.mp + 10 * count("蓝霸符"),
      ),
      shields: [] as { value: number; end: number }[],
      stun: 0,
      weak: 0,
      slow: 0,
      casts: 0,
      skillDmg: 0,
      absorbed: 0,
      shieldGiven: 0,
      burst: 0,
      period: 0,
      id: u.p,
      fans:
        h.name === "古拉加斯"
          ? 1 +
            0.12 *
              heroes.filter(
                (hero, j) => hero.tags.includes("K/DA") && units[j].star === 3,
              ).length
          : 1,
      hp,
      cap: hp,
      shield: 0,

      regen: 0,
      next: 0,
      hits: 0,
      dmg: 0,
      taken: 0,
      heal: 0,
      life: 0,
      cost: h.cost * 3 ** (u.star - 1),
      ap:
        1 +
        ((sum("法术加成") +
          (has("法师") ? [0, 25, 50, 80] : [0, 12, 18, 35])[mage]) *
          (1 + 0.15 * count("班克斯的魔法帽"))) /
          100,
      power: 1 + sum("物理加成") / 100,
      ad: h.ad,
      crit: (h.crit + sum("暴击率")) / 100,
      as: h.as * (1 + (sum("攻击速度") + [0, 20, 35, 55][dance]) / 100),
      armor: h.armor + sum("护甲"),
      mr: h.mr + sum("魔法抗性"),
      guard: guard ? (has("护卫") ? [0, 22, 55, 100][guard] : 15) : 0,
      mana:
        sum("法力回复") +
        (has("天才")
          ? [0, 2, 3, 5, 6][tier("天才")]
          : Number(tier("天才") > 0)),
      vamp: (sum("全能吸血") + [0, 8, 10, 12][dance]) / 100,
      amp: 1 + sum("伤害增幅") / 100,
      reduce: 1 - sum("伤害减免") / 100,
    };
  });
  return { members, tags, cost: members.reduce((a, u) => a + u.cost, 0) };
}
const row = (p: number) => Math.floor(p / 7);
const q = (p: number) => (p % 7) - Math.floor(row(p) / 2);
export function dist(a: number, b: number) {
  const x = q(a) - q(b),
    y = row(a) - row(b);
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y));
}
export const cells = Array.from({ length: 56 }, (_, i) => i);
const near = cells.map((p) => cells.filter((t) => dist(p, t) === 1));
export type Actor = ReturnType<typeof team>["members"][number];
export type Cue = {
  from: number;
  to: number;
  skillName?: string;
  kind: "hit" | "spell" | "heal" | "shield" | "cast" | "death" | "stun";
  amount: number;
  crit?: boolean;
};
export type Frame = {
  cues: Cue[];
  t: number;
  units: Actor[];
  events: string[];
};
export function run(s: Plan, seed = s.seed, record = true) {
  const units = [...team(s, true).members, ...team(s, false).members].sort(
    (a, b) => a.id - b.id,
  );
  const frames: Frame[] = [];
  let cues: Cue[] = [];
  let events: string[] = [],
    t = 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const label = (u: Actor) =>
    (u.side ? "蓝" : "红") + u.name + "#" + (u.id + 1);
  const snap = () => {
    if (record)
      frames.push({
        cues,
        t,
        events,
        units: units.map((u) => ({
          ...u,
          shields: u.shields.map((x) => ({ ...x })),
        })),
      });
    events = [];
    cues = [];
  };
  const alive = (side: boolean) =>
    units.filter((u) => u.side === side && u.hp > 0);
  snap();
  for (t = 1; t <= 180; t++) {
    const queue = units.filter((u) => u.hp > 0);
    for (const u of queue) {
      if (u.shield) {
        u.shields = u.shields.filter((x) => x.end > t);
        u.shield = u.shields.reduce((a, b) => a + b.value, 0);
      }
      if (t % 4 === 0) u.as += u.speedTick;
      if (t % 20 === 0) u.ap += u.apTick * u.apFactor;

      u.life = t / 4;
    }
    while (queue.length) {
      const u = queue.splice(Math.floor(rand() * queue.length), 1)[0];
      if (!u.hp) continue;
      const foes = alive(!u.side);
      if (!foes.length) break;
      u.mp = Math.min(u.max, u.mp + u.mana / 4);
      const action = resolveAction({
        emit: record
          ? (cue: Cue) =>
              cues.push({ ...cue, skillName: u.estimate ? "自定义" : u.skill })
          : undefined,
        u,
        t,
        foes,
        alive,
        rand,
        log: record ? (msg: string) => events.push(msg) : undefined,
        label,
      });
      action.pulse();
      if (!foes.every((v) => v.hp > 0)) {
        if (!alive(!u.side).length) break;
        foes.splice(0, foes.length, ...alive(!u.side));
      }
      if (u.stun > t || (t < u.next && !action.ready())) continue;
      const distance = Math.min(...foes.map((v) => dist(u.p, v.p)));
      const choices = foes.filter((v) => dist(u.p, v.p) === distance);
      const target = choices[Math.floor(rand() * choices.length)];
      if (distance > u.range) {
        if (t < u.next) continue;
        const steps = near[u.p].filter(
          (p) =>
            dist(p, target.p) < distance &&
            !units.some((v) => v.hp && v.p === p),
        );
        if (steps.length) {
          u.p = steps[Math.floor(rand() * steps.length)];
          u.next = t + 2;
        }
        continue;
      }
      action.act(target);
    }
    snap();
    if (!alive(true).length || !alive(false).length) break;
  }
  const a = alive(true).length,
    b = alive(false).length;
  return {
    frames,
    units,
    seconds: Math.min(t, 180) / 4,
    winner: a && b ? "平" : a ? "蓝" : "红",
    left: a + b,
  };
}
export function interval(w: number, n: number) {
  const p = w / n,
    z = 1.96,
    d = 1 + (z * z) / n,
    c = (p + (z * z) / (2 * n)) / d,
    r = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - r), Math.min(1, c + r)];
}

export function gaps(s: Plan) {
  const missing = s.units
    .filter((u) => !u.estimate && !spells.includes(u.name))
    .map((u) => u.name);
  const items = s.units
    .flatMap((u) => u.items)
    .filter(
      (n) =>
        !passiveItems.includes(n) &&
        pack(s).items.find((i) => i.name === n)?.recipe.length,
    );
  const traits = [true, false].flatMap((x) =>
    team(s, x)
      .tags.filter((t) => t.level && !supported.includes(t.name))
      .map((t) => t.name),
  );
  return {
    missing: [...new Set(missing)],
    items: [...new Set(items)],
    traits: [...new Set(traits)],
    manual: s.units.filter((u) => u.estimate).map((u) => u.name),
  };
}
