import current from "./19.19.4.json";
import previous from "./19.19.3.json";
export const packs = [current, previous];
export type Unit = { name: string; p: number; star: number; items: string[] };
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
        !Array.isArray(u.items) ||
        u.items.length > 3 ||
        u.items.some((i) => !v.items.some((e) => e.name === i)),
    )
  )
    throw Error("阵容格式、版本、坐标或装备无效");
  return s;
}
export const spells = ["纳尔", "塔里克", "吉格斯", "佐伊", "拉克丝", "可酷伯"];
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
    const h = heroes[i],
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
    const hp = Math.round(h.hp * 1.8 ** (u.star - 1)) + sum("生命上限");
    return {
      ...h,
      ...u,
      side,
      id: u.p,
      hp,
      cap: hp,
      shield: 0,
      until: 0,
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
        (sum("法术加成") +
          (has("法师") ? [0, 25, 50, 80] : [0, 12, 18, 35])[mage]) /
          100,
      power: 1 + sum("物理加成") / 100,
      ad: h.ad * 1.5 ** (u.star - 1),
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
type Actor = ReturnType<typeof team>["members"][number];
export type Frame = { t: number; units: Actor[]; events: string[] };
export function run(s: Plan, seed = s.seed, record = true) {
  const units = [...team(s, true).members, ...team(s, false).members].sort(
    (a, b) => a.id - b.id,
  );
  const frames: Frame[] = [];
  let events: string[] = [],
    t = 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const label = (u: Actor) =>
    (u.side ? "蓝" : "红") + u.name + "#" + (u.id + 1);
  const snap = () => {
    if (record) frames.push({ t, events, units: units.map((u) => ({ ...u })) });
    events = [];
  };
  const alive = (side: boolean) =>
    units.filter((u) => u.side === side && u.hp > 0);
  function heal(u: Actor, n: number) {
    const amount = Math.min(u.cap - u.hp, Math.round(n));
    if (amount > 0) {
      u.hp += amount;
      u.heal += amount;
      if (record) events.push(label(u) + " 治疗 +" + amount);
    }
  }
  snap();
  for (t = 1; t <= 180; t++) {
    const queue = units.filter((u) => u.hp > 0);
    for (const u of queue) {
      if (t >= u.until) u.shield = 0;
      if (t % 4 === 0 && t <= u.regen) heal(u, [35, 45, 60][u.star - 1] * u.ap);
      u.life = t / 4;
    }
    while (queue.length) {
      const u = queue.splice(Math.floor(rand() * queue.length), 1)[0];
      if (!u.hp) continue;
      const foes = alive(!u.side);
      if (!foes.length) break;
      u.mp = Math.min(u.max, u.mp + u.mana / 4);
      if (t < u.next) continue;
      const distance = Math.min(...foes.map((v) => dist(u.p, v.p)));
      const choices = foes.filter((v) => dist(u.p, v.p) === distance);
      const target = choices[Math.floor(rand() * choices.length)];
      if (distance > u.range) {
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
      u.next = Math.max(t - 0.99, u.next) + 4 / Math.min(5, u.as);
      const k = u.star - 1;
      function hit(v: Actor, n: number, magic = false) {
        if (!v.hp) return;
        const res =
          (magic ? v.mr : v.armor) +
          (alive(v.side).some((a) => a.tags.includes("护卫")) ? v.guard : 0);
        const raw = Math.round(
          (n * (magic ? u.ap : u.power) * u.amp * v.reduce * 100) / (100 + res),
        );
        const block = Math.min(raw, v.shield),
          amount = Math.min(v.hp, raw - block);
        v.shield -= block;
        v.hp -= amount;
        v.taken += amount;
        u.dmg += amount;
        v.mp = Math.min(v.max, v.mp + amount * 0.05);
        if (record)
          events.push(
            label(u) +
              " → " +
              label(v) +
              " −" +
              amount +
              (block ? " 护盾吸收 " + block : "") +
              (v.hp ? "" : " · 阵亡"),
          );
        heal(u, amount * u.vamp);
      }
      if (
        u.max &&
        u.mp >= u.max &&
        spells.includes(u.name) &&
        u.name !== "纳尔"
      ) {
        u.mp = 0;
        if (record) events.push(label(u) + " 施法");
        switch (u.name) {
          case "吉格斯":
            for (const v of foes)
              if (dist(target.p, v.p) <= 1)
                hit(
                  v,
                  (v === target ? [155, 235, 355] : [70, 105, 160])[k],
                  true,
                );
            break;
          case "拉克丝":
          case "佐伊": {
            const lux = u.name === "拉克丝";
            const other = foes
              .filter((v) => v !== target)
              .sort((a, b) => dist(target.p, a.p) - dist(target.p, b.p))[0];
            hit(target, (lux ? [300, 450, 675] : [470, 705, 1200])[k], true);
            if (lux && other) hit(other, [160, 240, 360][k], true);
            break;
          }
          case "塔里克": {
            const ally = alive(u.side)
              .filter((v) => v !== u && v.hp < v.cap)
              .sort((a, b) => dist(a.p, u.p) - dist(b.p, u.p))[0];
            for (const v of ally ? [u, ally] : [u]) {
              v.shield = Math.round([275, 350, 500][k] * u.ap);
              v.until = t + 16;
              if (record) events.push(label(v) + " 护盾 +" + v.shield);
            }
            break;
          }
          case "可酷伯":
            u.regen = t + 32;
            break;
        }
      } else {
        u.hits++;
        if (u.name === "纳尔" && u.hits % 3 === 0) {
          hit(target, [120, 180, 270][k]);
          u.as += 0.063 * u.ap;
          u.mp = 0;
        } else {
          hit(target, u.ad * (rand() < u.crit ? 1.4 : 1));
          if (u.name === "吉格斯") hit(target, [33, 50, 75][k], true);
          u.mp = Math.min(u.max, u.mp + (u.name === "纳尔" ? 1 : 10));
        }
      }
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
