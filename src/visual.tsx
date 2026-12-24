import { localArt } from "./Art";
import type { Frame } from "./model";
import catalog from "./19.19.4.json";
const cache = new Map<string, string>();
function image(key: string, make: () => string) {
  if (!cache.has(key))
    cache.set(
      key,
      "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
            make() +
            "</svg>",
        ),
    );
  return cache.get(key)!;
}
export function avatar(name: string) {
  if (localArt.has(name)) return localArt.get(name)!;
  return image(name, () => {
    const i = catalog.heroes.findIndex((h) => h.name === name);
    const h = (i * 137 + 185) % 360,
      c = "hsl(" + h + ",78%,66%)",
      d = "hsl(" + ((h + 38) % 360) + ",68%,33%)";
    const ear = [
      "M9 31L5 6 26 21",
      "M14 34Q-1 22 14 3Q9 19 28 18",
      "M16 38L1 23 12 24 6 13 29 22",
      "M12 32L14 10 30 6 21 25",
      "M12 30Q-1 13 26 12L24 24",
    ][i % 5];
    const helm = [
      "M10 26L32 5 54 26 32 20",
      "M9 29L20 9 32 17 44 9 55 29 32 21",
      "M11 29Q32 -9 53 29L32 19",
      "M14 25L32 1 50 25 32 28",
    ][Math.floor(i / 5) % 4];
    const eye = [
      '<path d="M16 29L29 34 23 37 19 35Z"/>',
      '<ellipse cx="23" cy="33" rx="4.5" ry="5"/>',
      '<path d="M16 31H28L25 36H20Z"/>',
    ][i % 3];
    return (
      '<defs><linearGradient id="a" x2=".3" y2="1"><stop stop-color="' +
      c +
      '"/><stop offset="1" stop-color="' +
      d +
      '"/></linearGradient></defs><circle cx="32" cy="32" r="32" fill="#0b1423"/><circle cx="32" cy="32" r="28" fill="' +
      d +
      '"/><path d="M0 64Q32 26 64 64" fill="#101828"/><g id="half"><path d="' +
      ear +
      'Z" fill="url(#a)" stroke="#132239" stroke-width="2"/><path d="M8 28L20 38 29 53 10 45" fill="' +
      c +
      '"/></g><use href="#half" transform="translate(64) scale(-1 1)"/><path d="M11 24L32 13 53 24 46 42 32 55 18 42Z" fill="#10172a"/><path d="' +
      helm +
      'Z" fill="url(#a)"/><path d="M32 13L37 22 32 32 27 22Z" fill="#ffedb8"/><g fill="#edffff" id="eye">' +
      eye +
      '</g><use href="#eye" transform="translate(64) scale(-1 1)"/><path d="M14 37L32 45 50 37 32 55Z" fill="url(#a)"/><path d="M32 35L37 42 32 49 27 42Z" fill="' +
      c +
      '"/>'
    );
  });
}
export function gear(name: string) {
  if (localArt.has(name)) return localArt.get(name)!;
  return image("item" + name, () => {
    const i = catalog.items.findIndex((x) => x.name === name);
    const icon = /弓|弩|轻语/.test(name)
      ? "M9 9Q56 8 55 55L9 9M12 52L50 14M39 14H50V25"
      : /甲|盾|袍|衣|斗篷|腰带|冕/.test(name)
        ? "M32 8L54 17Q54 43 32 56Q10 43 10 17ZM32 15V47"
        : /棒|杖|火花|泪|霸符|帽/.test(name)
          ? "M11 54L36 29M34 30L28 15 45 6 56 19 48 34ZM42 16V23"
          : /拳|手|链/.test(name)
            ? "M12 26L21 17 27 21 35 12 52 28 44 47 25 53ZM21 17L31 29M32 19L41 28"
            : "M10 54L22 42M12 32L32 52M19 36L43 10 55 8 52 21 28 44Z";
    const c = "hsl(" + ((i * 97 + 18) % 360) + ",85%,70%)";
    return (
      '<rect x="2" y="2" width="60" height="60" rx="11" fill="#10172b" stroke="' +
      c +
      '" stroke-width="4"/><path d="' +
      icon +
      '" fill="' +
      c +
      '" fill-opacity=".32" stroke="' +
      c +
      '" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="50" r="6" fill="#ffe3a2"/>'
    );
  });
}
export function point(p: number) {
  const r = Math.floor(p / 7);
  return [50 + (p % 7) * 100 + (r % 2) * 50, 59 + r * 86.6];
}
export function Overlay({
  frames,
  tick,
  speed,
  playing,
}: {
  frames: Frame[];
  tick: number;
  speed: number;
  playing: boolean;
}) {
  const slots = new Map<number, number>();
  return (
    <g pointerEvents="none" className="effects">
      {frames
        .slice(Math.max(0, tick - 2), tick + 1)
        .reverse()
        .map((f) =>
          f.cues.map(({ from, to, kind, amount, crit, skillName }, i) => {
            const age = tick - f.t;
            if (age && (!playing || kind === "hit" || kind === "death"))
              return null;
            const [x, y] = point(from),
              [a, b] = point(to);
            const pulses = f.cues.filter(
              (c) => c.from === from && c.to === to && c.kind === kind,
            );
            const primary = pulses[0] === f.cues[i];
            const color = {
              hit: "#ffcb7a",
              spell: "#d2a2ff",
              heal: "#68ffc4",
              shield: "#82e4ff",
              cast: "#fff2ae",
              death: "#ff766e",
              stun: "#ffd26d",
            }[kind];
            const slot = slots.get(to) || 0;
            const damage = kind === "hit" || kind === "spell";
            const group = f.cues.filter(
              (c) =>
                c.to === to &&
                (damage
                  ? c.kind === "hit" || c.kind === "spell"
                  : c.kind === kind),
            );
            const show = group[0] === f.cues[i] && slot < 3 && (!age || !slot);
            if (show) {
              slots.set(to, slot + 1);
              amount = group.reduce((n, c) => n + c.amount, 0);
              crit = group.some((c) => c.crit);
            }
            const label =
              kind === "death"
                ? "阵亡"
                : kind === "cast"
                  ? skillName?.slice(0, 5) || "施法"
                  : kind === "stun"
                    ? "眩晕"
                    : kind === "shield"
                      ? "盾 +" + amount
                      : kind === "heal"
                        ? "+" + amount
                        : (crit ? "暴击 " : "") +
                          (amount ? "−" + amount : "格挡");
            return (
              <g
                key={f.t + "-" + i}
                data-effect={kind}
                data-skill={skillName}
                opacity={1 - age * 0.26}
              >
                {!age && (
                  <g>
                    {primary && kind === "spell" && pulses.length > 1 && (
                      <text
                        x={a + 28}
                        y={b + 20}
                        fill="#fff"
                        stroke="#090f18"
                        strokeWidth="3"
                        paintOrder="stroke"
                        fontSize="19"
                      >
                        ×{pulses.length}
                      </text>
                    )}
                    {primary && kind === "shield" && (
                      <path
                        d={
                          "M" +
                          a +
                          " " +
                          (b - 42) +
                          " l36 14 v27 q0 26 -36 44 q-36 -18 -36 -44 v-27Z"
                        }
                        fill="#69d8ff33"
                        stroke="#a8eaff"
                        strokeWidth="3"
                      />
                    )}
                    {primary && kind === "heal" && (
                      <path
                        d={
                          "M" +
                          (a - 14) +
                          " " +
                          b +
                          "h28 M" +
                          a +
                          " " +
                          (b - 14) +
                          "v28"
                        }
                        stroke="#7effae"
                        strokeWidth="7"
                      />
                    )}
                    {primary && kind === "stun" && (
                      <ellipse
                        cx={a}
                        cy={b - 24}
                        rx="30"
                        ry="9"
                        strokeDasharray="8 4"
                        stroke="#ffd65d"
                        strokeWidth="4"
                        fill="none"
                      />
                    )}
                    {primary &&
                      kind === "spell" &&
                      skillName === "电流冲击" && (
                        <path
                          d={
                            "M" +
                            x +
                            " " +
                            y +
                            " L" +
                            ((x + a) / 2 + 9) +
                            " " +
                            ((y + b) / 2 - 8) +
                            " l-18 16 L" +
                            a +
                            " " +
                            b
                          }
                          stroke="#affaff"
                          strokeWidth="5"
                          fill="none"
                        />
                      )}
                    {primary && from !== to && (
                      <>
                        <path
                          d={"M" + x + " " + y + " L" + a + " " + b}
                          stroke={color}
                          opacity=".66"
                          strokeWidth={kind === "hit" ? 2 : 5}
                          strokeDasharray={kind === "hit" ? "7 5" : undefined}
                        />
                        <circle cx={a} cy={b} r="5" fill="white">
                          {playing && (
                            <animateTransform
                              attributeName="transform"
                              type="translate"
                              from={x - a + " " + (y - b)}
                              to="0 0"
                              dur={0.19 / speed + "s"}
                            />
                          )}
                        </circle>
                      </>
                    )}
                    <circle
                      cx={a}
                      cy={b}
                      r="39"
                      stroke={color}
                      strokeWidth={kind === "hit" ? 1.5 : 3}
                      fill={color}
                      fillOpacity=".09"
                    >
                      {playing && (
                        <animate
                          attributeName="r"
                          from="14"
                          to="46"
                          dur={0.23 / speed + "s"}
                        />
                      )}
                    </circle>
                  </g>
                )}
                {show && (
                  <text
                    x={a}
                    y={Math.max(19, b - 39) + 19 * slot - age * 3}
                    fontWeight="900"
                    fontSize={crit ? 19 : 17}
                    fill={color}
                    stroke="#09111f"
                    strokeWidth="4"
                    paintOrder="stroke"
                    textAnchor="middle"
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          }),
        )}
    </g>
  );
}
export function Ranking({ frame }: { frame: Frame }) {
  const units = [...frame.units].sort((a, b) => b.dmg - a.dmg);
  return (
    <section className="ranking">
      <h2>
        实时输出 <small>{(frame.t / 4).toFixed(2)} 秒</small>
      </h2>
      {units.map((u) => (
        <div
          key={u.id}
          className={u.side ? "cyan" : "rose"}
          style={{ opacity: u.hp ? 1 : 0.55 }}
        >
          <img src={avatar(u.name)} alt="" />
          <div>
            {u.name}{" "}
            <small>
              #{u.id + 1} {u.hp ? "" : "阵亡"}
              <br />
              {u.estimate ? "自定义" : u.skill} · {u.casts} 次{" "}
              {u.hp && u.max > 0 ? " · " + Math.floor(u.mp) + "/" + u.max : ""}
            </small>
            <div className="meter">
              <div
                style={{
                  width: (100 * u.dmg) / Math.max(1, units[0].dmg) + "%",
                }}
              />
            </div>
          </div>
          <b>{u.dmg}</b>
        </div>
      ))}
      <p>
        金色为普攻，紫色为技能伤害，绿色为治疗，浅蓝为护盾。连线表示结算目标。
      </p>
    </section>
  );
}
