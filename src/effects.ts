import { cells, dist, type Actor, type Cue } from "./model";
import { spells } from "./profiles";
type Context = {
  emit?: (cue: Cue) => void;
  u: Actor;
  t: number;
  foes: Actor[];
  alive: (side: boolean) => Actor[];
  rand: () => number;
  log?: (s: string) => void;
  label: (u: Actor) => string;
};
export function resolveAction({
  u,
  t,
  foes,
  alive,
  rand,
  log,
  emit,
  label,
}: Context) {
  const k = u.star - 1,
    custom = u.estimate;
  const around = (center: Actor, r = 1) =>
    foes.filter((v) => v.hp && dist(v.p, center.p) <= r);
  // Project occupied hex centres onto the aim line. Use the hex inradius as the collision radius.
  function firstOnLine(end: Actor) {
    const xy = (p: number) => [
      (p % 7) + (Math.floor(p / 7) % 2) * 0.5,
      (Math.floor(p / 7) * Math.sqrt(3)) / 2,
    ];
    const [x, y] = xy(u.p),
      [a, b] = xy(end.p),
      dx = a - x,
      dy = b - y,
      len = Math.hypot(dx, dy);
    let best = end,
      along = len;
    for (const v of foes) {
      const [vx, vy] = xy(v.p),
        d = ((vx - x) * dx + (vy - y) * dy) / len;
      if (
        d > 0 &&
        d < along &&
        Math.abs((vx - x) * dy - (vy - y) * dx) / len <= 0.5
      ) {
        best = v;
        along = d;
      }
    }
    return best;
  }
  function heal(v: Actor, n: number) {
    const amount = Math.min(v.cap - v.hp, Math.round(n));
    if (amount > 0 && v.hp) {
      v.hp += amount;
      u.heal += amount;
      emit?.({ from: u.p, to: v.p, kind: "heal", amount });
      log?.(label(u) + " 治疗 " + label(v) + " +" + amount);
    }
  }
  function shield(v: Actor, n: number, seconds = 4, flat = 0) {
    const value = Math.round(n * u.ap + flat);
    if (!value) return;
    v.shields.push({ value, end: t + seconds * 4 });
    v.shields.sort((a, b) => a.end - b.end);
    v.shield += value;
    u.shieldGiven += value;
    emit?.({ from: u.p, to: v.p, kind: "shield", amount: value });
    log?.(label(u) + " → " + label(v) + " 护盾 +" + value);
  }
  function stun(v: Actor, seconds = 1.5) {
    if (!v.hp || !seconds) return;
    if (v.immune >= t) {
      log?.(label(v) + " 免控");
      return;
    }
    emit?.({ from: v.p, to: v.p, kind: "stun", amount: 0 });
    v.stun = Math.max(v.stun, t + seconds * 4);
    log?.(label(v) + " 眩晕 " + seconds + " 秒");
  }
  function hit(v: Actor, n: number, magic = true, skill = true, flat = 0) {
    if (!v.hp || !n) return 0;
    const res =
      (magic ? v.mr : v.armor) +
      (v.guard && alive(v.side).some((a) => a.tags.includes("护卫"))
        ? v.guard
        : 0);
    const crit = (!skill || u.critSkill > 0) && rand() < u.crit;
    const reduction =
      v.name === "凯南" && !v.estimate ? 7 + [6, 9, 14][v.star - 1] * v.ap : 0;
    const raw = Math.max(
      0,
      Math.round(
        ((n * (magic ? u.ap : u.power) + flat) *
          (crit ? 1.4 + 0.1 * Math.max(0, u.critSkill - 1) : 1) *
          Math.max(0, u.amp - (u.weak > t ? 0.1 : 0)) *
          v.reduce *
          100) /
          (100 + res) -
          reduction,
      ),
    );
    let remaining = raw;
    while (remaining && v.shields.length) {
      const layer = v.shields[0],
        block = Math.min(layer.value, remaining);
      remaining -= block;
      layer.value -= block;
      v.shield -= block;
      v.absorbed += block;
      if (!layer.value) v.shields.shift();
    }
    const amount = Math.min(v.hp, remaining);
    v.hp -= amount;
    emit?.({ from: u.p, to: v.p, kind: skill ? "spell" : "hit", amount, crit });
    if (!v.hp) emit?.({ from: v.p, to: v.p, kind: "death", amount: 0 });
    v.taken += amount;
    u.dmg += amount;
    if (skill) u.skillDmg += amount;
    v.mp = Math.min(v.max, v.mp + amount * 0.05);
    log?.(
      label(u) +
        (skill ? " 技能" : " 普攻") +
        (crit ? "暴击" : "") +
        " → " +
        label(v) +
        " −" +
        amount +
        (raw > remaining ? " 护盾吸收 " + (raw - remaining) : "") +
        (v.hp ? "" : " · 阵亡"),
    );
    heal(u, amount * u.vamp);
    if (u.gun)
      heal(
        alive(u.side).sort((a, b) => a.hp / a.cap - b.hp / b.cap)[0],
        amount * u.gun,
      );
    return amount;
  }
  function pulse() {
    if (custom) return;
    if (u.name === "凯南" && t % 4 === 0 && around(u).length) {
      u.casts++;
      emit?.({ from: u.p, to: u.p, kind: "cast", amount: 0 });
      log?.(label(u) + " " + u.skill + " 周期触发");
      for (const v of around(u)) hit(v, [12, 18, 30][k]);
    }
    if (t !== u.period || t > u.regen) return;
    u.period += 4;
    if (u.name === "可酷伯") heal(u, [35, 45, 60][k] * u.ap + 0.01 * u.cap);
    if (u.name === "古拉加斯")
      heal(u, ([60, 66, 74][k] * u.ap + 0.02 * u.cap) * u.fans);
    if (u.name === "内瑟斯") {
      for (const a of alive(u.side))
        if (dist(a.p, u.p) <= 2)
          heal(a, (a === u ? [100, 130, 225] : [20, 30, 50])[k] * u.ap);
      for (const v of around(u, 2)) hit(v, [30, 45, 70][k]);
    }
  }
  function ready() {
    return !!(
      u.max &&
      u.mp >= u.max &&
      !u.burst &&
      u.regen < t &&
      (custom ||
        (spells.includes(u.name) && !["纳尔", "凯南"].includes(u.name)))
    );
  }
  function act(target: Actor) {
    const speed =
      u.as * (u.slow > t ? 0.8 : 1) +
      (u.burst ? (0.3 + 0.2 * u.ap) * u.baseSpeed : 0);
    u.next = Math.max(t - 0.99, u.next) + 4 / Math.min(4, speed);
    if (!ready()) {
      u.hits++;
      if (!custom && u.name === "纳尔" && u.hits % 3 === 0) {
        u.casts++;
        emit?.({ from: u.p, to: u.p, kind: "cast", amount: 0 });
        log?.(label(u) + " " + u.skill + " 第三击");
        hit(target, [120, 180, 270][k], false);
        u.as += 0.09 * u.baseSpeed * u.ap;
        u.mp = 0;
      } else {
        if (u.burst) {
          for (let i = 0; i < 3; i++) hit(target, [33, 50, 76][k], false);
          u.burst--;
        } else hit(target, u.ad, false, false);
        if (!custom && u.name === "卡莎" && u.hits % 3 === 0) {
          for (let i = 0; i < 3; i++)
            hit(target, [35, 53, 85][k], false, true, [6, 9, 15][k] * u.ap);
        }
        if (!custom && u.name === "吉格斯") hit(target, [33, 50, 75][k]);
        if (!custom && u.name === "古拉加斯" && t <= u.regen)
          hit(
            target,
            [60, 80, 100][k] * u.fans,
            true,
            true,
            0.06 * u.cap * u.fans,
          );
        u.mp = Math.min(
          u.max,
          u.mp + (!custom && u.name === "纳尔" ? 1 : 10 + u.manaHit),
        );
      }
      return;
    }
    u.mp = 0;
    u.casts++;
    emit?.({ from: u.p, to: u.p, kind: "cast", amount: 0 });
    log?.(
      label(u) + (custom ? " 自定义" : " " + u.skill) + " 施法 #" + u.casts,
    );
    if (custom) {
      heal(u, custom.heal * u.ap);
      shield(u, custom.shield, custom.seconds);
      for (const v of around(target, custom.radius)) {
        for (let i = 0; i < custom.hits; i++) {
          hit(v, custom.magic);
          hit(v, custom.physical, false);
        }
        stun(v, custom.stun);
      }
      return;
    }
    switch (u.name) {
      case "吉格斯":
        for (const v of around(target))
          hit(v, (v === target ? [155, 235, 355] : [70, 105, 160])[k]);
        break;
      case "拉克丝": {
        const second = foes
          .filter((v) => v !== target)
          .sort((a, b) => dist(a.p, target.p) - dist(b.p, target.p))[0];
        hit(target, [300, 450, 675][k]);
        if (second) hit(second, [160, 240, 360][k]);
        u.mp = 8 * foes.filter((v) => !v.hp).length;
        break;
      }
      case "佐伊":
        hit(
          firstOnLine(
            foes.reduce((a, b) => (dist(a.p, u.p) >= dist(b.p, u.p) ? a : b)),
          ),
          [470, 705, 1200][k],
        );
        break;
      case "塔里克": {
        const ally = alive(u.side)
          .filter((v) => v !== u && v.hp < v.cap)
          .sort((a, b) => dist(a.p, u.p) - dist(b.p, u.p))[0];
        for (const v of ally ? [u, ally] : [u]) shield(v, [275, 350, 500][k]);
        break;
      }
      case "内瑟斯":
      case "古拉加斯":
      case "可酷伯":
        u.regen = t + (u.name === "可酷伯" ? 32 : 20);
        u.period = t + 4;
        break;
      case "莉莉娅":
        heal(u, [330, 400, 600][k] * u.ap);
        for (const v of around(target)) {
          hit(v, [120, 180, 270][k]);
          v.weak = t + 20;
        }
        break;
      case "伊莉丝": {
        if (u.casts === 1) {
          const gain = Math.round([280, 330, 400][k] * u.ap);
          u.hp += gain;
          u.cap += gain;
        } else heal(u, [230, 300, 350][k] * u.ap);
        const v = firstOnLine(foes.reduce((a, b) => (a.dmg >= b.dmg ? a : b)));
        hit(v, [90, 135, 200][k]);
        stun(v);
        break;
      }
      case "韦鲁斯":
        for (const v of around(target)) {
          hit(
            v,
            ([245, 370, 590][k] + ([30, 45, 70][k] * u.ap) / u.power) *
              (v === target ? 1 : 0.5),
            false,
          );
          if (t > v.immune) v.slow = t + 16;
        }
        break;
      case "卡特琳娜":
        for (const v of around(u)) hit(v, [120, 180, 285][k]);
        hit(target, [240, 360, 610][k]);
        break;
      case "妮蔻":
        for (let i = 0; i < 3; i++) hit(target, [74, 110, 165][k]);
        break;
      case "布隆":
        shield(u, [275, 325, 375][k], 4, 0.1 * u.cap);
        for (const v of around(u)) {
          hit(v, [120, 180, 300][k]);
          stun(v);
        }
        break;
      case "贾克斯":
        heal(u, 0.2 * hit(target, [190, 285, 450][k]));
        u.as += u.baseSpeed * 0.15;
        break;
      case "雷克顿": {
        const gain = Math.round([180, 230, 325][k] * u.ap);
        u.cap += gain;
        u.hp += gain;
        for (const v of around(u))
          hit(v, [100, 145, 240][k], false, true, 0.08 * u.cap);
        break;
      }
      case "俄洛伊":
        heal(u, [285, 335, 520][k] * u.ap);
        for (const v of around(target))
          if (
            v === target ||
            (dist(v.p, u.p) === 2 &&
              dist(v.p, target.p) === 1 &&
              cells.filter((p) => dist(p, u.p) === 1 && dist(p, v.p) === 1)
                .length === 1)
          )
            hit(v, [120, 180, 270][k]);
        break;
      case "安妮":
        shield(u, [300, 350, 475][k]);
        for (const v of around(target)) hit(v, [80, 120, 180][k]);
        break;
      case "伊泽瑞尔":
        for (const v of around(target)) {
          const factor = v === target ? 1 : 0.33;
          hit(
            v,
            [220, 330, 505][k] * factor,
            false,
            true,
            [33, 50, 77][k] * u.ap * factor,
          );
        }
        break;
      case "卡尔萨斯": {
        let factor = 1;
        for (const v of [
          target,
          ...foes
            .filter((v) => v !== target)
            .sort((a, b) => dist(u.p, a.p) - dist(u.p, b.p)),
        ]) {
          hit(v, [440, 660, 1000][k] * factor);
          if (v.hp) break;
          factor *= 0.7;
        }
        break;
      }
      case "阿木木":
        heal(u, [450, 575, 725][k] * u.ap);
        for (const v of [...foes]
          .sort((a, b) => dist(u.p, a.p) - dist(u.p, b.p))
          .slice(0, 4)) {
          hit(v, [100, 150, 240][k]);
          stun(v, [1.25, 1.5, 1.75][k]);
        }
        break;
      case "卡莎":
        u.as += 0.15 * u.baseSpeed;
        break;
      case "辛德拉": {
        const second = foes
          .filter((v) =>
            u.side
              ? Math.floor(v.p / 7) < Math.floor(target.p / 7)
              : Math.floor(v.p / 7) > Math.floor(target.p / 7),
          )
          .sort(
            (a, b) =>
              a.items.length - b.items.length ||
              dist(target.p, a.p) - dist(target.p, b.p),
          )[0];
        hit(target, [365, 550, 890][k]);
        if (second) hit(second, [115, 170, 275][k]);
        break;
      }
      case "阿狸": {
        const n = Math.min(14, 4 + 2 * u.casts);
        if (n === 14) hit(target, [235, 350, 2000][k]);
        const targets = n === 14 ? around(target, 2) : [target];
        if (targets.length)
          for (let i = 0; i < n; i++)
            hit(targets[i % targets.length], [27, 40, 400][k]);
        break;
      }
      case "蕾欧娜": {
        shield(u, [625, 775, 1500][k]);
        for (let i = 0; i < 7; i++) {
          const targets = around(u, 2);
          if (!targets.length) break;
          const v = targets[i % targets.length];
          hit(v, [50, 75, 1500][k]);
          v.mr = Math.max(0, v.mr - 4);
        }
        break;
      }
      case "艾希":
        u.burst = 6;
        break;
    }
  }
  return { pulse, act, ready };
}
