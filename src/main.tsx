import { Art } from "./Art";
import { avatar, gear, point, Overlay, Ranking } from "./visual";
import InlineWorker from "./worker.ts?worker&inline";
import { Coverage, Skill } from "./Skill";
import { passiveItems } from "./profiles";
import { Research } from "./Research";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { create } from "zustand";
import { openDB } from "idb";
import {
  pack,
  packs,
  team,
  blue,
  spells,
  supported,
  validate,
  cells,
  example,
  run,
  interval,
  type Plan,
  type Unit,
} from "./model";
import type { Stats } from "./batch";
import "./style.css";
const store = create<{ s: Plan }>(() => ({ s: example }));
const db = () =>
  openDB("jcc-lab", 1, {
    upgrade: (d) => {
      d.createObjectStore("plans");
    },
  });
const percent = (p: number) => (100 * p).toFixed(1) + "%";
const costColors = ["", "#b8c6cb", "#5bdcaa", "#72b1ff", "#c895ff", "#ffca70"];
function App() {
  const [, redraw] = useState(0);
  const s = store((x) => x.s),
    v = pack(s),
    a = team(s, true),
    b = team(s, false);
  const [pos, select] = useState<number | null>(50),
    [brush, setBrush] = useState(""),
    [query, search] = useState(""),
    [cost, filter] = useState(0),
    [tag, setTag] = useState("");
  const [film, setFilm] = useState<ReturnType<typeof run>>(),
    [tick, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1);
  const [stats, show] = useState<Stats[]>([]),
    [base, pin] = useState<Plan>(),
    [count, setCount] = useState(100),
    [progress, report] = useState(-1);
  const [slots, names] = useState<string[]>([]),
    [title, nameSlot] = useState("我的阵容"),
    [msg, notify] = useState("");
  const worker = useRef<Worker | null>(null),
    drag = useRef<number | null>(null);
  const busy = progress >= 0,
    frame = film?.frames[tick],
    last = (film?.frames.length || 1) - 1;
  const units = [...a.members, ...b.members],
    focus = units.find((u) => u.id === pos);
  const [experiment, allow] = useState(false);
  const [fx, setFx] = useState(true);
  const [skillOnly, setSkillOnly] = useState(false);
  const [modeled, filterModeled] = useState(false);
  const unknown = units.filter((u) => !u.estimate && !spells.includes(u.name));
  const ready = !!(a.members.length && b.members.length);
  useEffect(() => {
    db()
      .then((d) => d.getAllKeys("plans"))
      .then((keys) => names(keys.map(String)))
      .catch(() => notify("浏览器禁用本地存储，请用 JSON 导出"));
    return () => worker.current?.terminate();
  }, []);
  useEffect(() => {
    if (!playing || !film) return;
    if (tick === last) {
      play(false);
      return;
    }
    const id = setTimeout(() => seek(tick + 1), 250 / speed);
    return () => clearTimeout(id);
  }, [tick, playing, speed, film]);
  function stop() {
    worker.current?.terminate();
    worker.current = null;
    report(-1);
  }
  function edit() {
    play(false);
    setFilm(undefined);
    seek(0);
  }
  function change(next: Plan) {
    try {
      validate(next);
      allow(false);
      stop();
      edit();
      show([]);
      notify("");
      store.setState({ s: next });
    } catch {
      notify("无法读取方案，请检查版本、棋子、装备与坐标。");
    }
  }
  function update(u: Unit) {
    const { name, p, star, items, estimate } = u;
    change({
      ...s,
      units: [
        ...s.units.filter((x) => x.p !== p),
        { name, p, star, items, estimate },
      ],
    });
    select(p);
  }
  function place(p: number, from: number | null = null) {
    if (film || busy) return;
    const src = from ?? (brush ? null : pos);
    if (from === null && brush) {
      update({ name: brush, p, star: 1, items: [] });
      setBrush("");
      return;
    }
    if (
      src !== null &&
      s.units.some((u) => u.p === src) &&
      (from !== null || !s.units.some((u) => u.p === p))
    ) {
      change({
        ...s,
        units: s.units.map((u) => ({
          ...u,
          p: u.p === src ? p : u.p === p ? src : u.p,
        })),
      });
    }
    select(p);
  }
  function start() {
    if (!ready || (unknown.length && !experiment)) return;
    setFilm(run(s));
    seek(0);
    play(true);
    setBrush("");
    show([]);
    notify("");
  }
  function compute() {
    if (!experiment) return;
    if (!ready || !Number.isInteger(count) || count < 1 || count > 10000) {
      notify("请填写 1 到 10000 的整数");
      return;
    }
    edit();
    show([]);
    notify("");
    report(0);
    const w = new InlineWorker();
    worker.current = w;
    w.onmessage = ({ data }) => {
      if (data.results) {
        show(data.results);
        stop();
      } else report(data.progress);
    };
    w.onerror = () => {
      stop();
      notify("计算失败，请检查浏览器与工作线程支持");
    };
    w.postMessage({
      plans: base ? [s, { ...base, seed: s.seed }] : [s],
      n: count,
    });
  }
  async function save(load = false) {
    try {
      const key = title.trim();
      if (!key) throw Error();
      const d = await db();
      if (load) {
        const value = await d.get("plans", key);
        change(validate(value));
        select(null);
        setBrush("");
      } else {
        if (slots.includes(key) && !confirm("覆盖同名阵容？")) return;
        await d.put("plans", s, key);
        names([...new Set([...slots, key])]);
        notify("已保存到本机");
      }
    } catch {
      notify("存取失败，请检查存档名称或浏览器权限");
    }
  }
  function exportPlan() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }),
    );
    link.download = "jcc-" + s.version + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const rows =
    stats[0]?.rows || frame?.units.map((u) => ({ ...u, p: u.id })) || [];
  return (
    <main>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3 items-center">
          <span className="logo">◈</span>
          <div>
            <h1>
              金铲铲之战 <em>/</em> 对局分析台
            </h1>
            <small>国服 · S20 棱彩音乐盛典　 /　非官方估算工具</small>
          </div>
        </div>
        <div className="line">
          <select
            aria-label="补丁版本"
            value={s.version}
            onChange={(e) => change({ ...s, version: e.target.value })}
          >
            {packs.map((p) => (
              <option key={p.version}>{p.version}</option>
            ))}
          </select>
          <button onClick={exportPlan}>导出</button>
          <label className="btn">
            导入
            <input
              hidden
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  try {
                    if (f.size > 100000) throw Error();
                    change(validate(JSON.parse(await f.text())));
                    select(null);
                    setBrush("");
                  } catch {
                    notify("无效阵容文件，当前方案已保留");
                  }
              }}
            />
          </label>
        </div>
      </header>
      <Art refresh={() => redraw((n) => n + 1)} />
      {msg && (
        <div role="status" className="notice">
          {msg}
        </div>
      )}
      <div className="layout">
        <section className="library">
          <h2>
            棋子库 <small>{v.heroes.length} 名</small>
          </h2>
          <input
            className="w-full"
            placeholder="搜索棋子、技能或羁绊"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="line my-2">
            {[0, 1, 2, 3, 4, 5].map((c) => (
              <button
                key={c}
                style={{ color: costColors[c] }}
                className={"grow " + (cost === c ? "active" : "")}
                onClick={() => filter(c)}
              >
                {c || "全"}
              </button>
            ))}
          </div>
          <select
            aria-label="羁绊筛选"
            className="w-full"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
          >
            <option value="">全部羁绊</option>
            {[...new Set(v.heroes.flatMap((h) => h.tags))].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <label className="toggle">
            <input
              type="checkbox"
              checked={modeled}
              onChange={(e) => filterModeled(e.target.checked)}
            />
            仅看内置技能 · {spells.length} 名
          </label>
          <div className="list">
            {v.heroes
              .filter((h) => !modeled || spells.includes(h.name))
              .filter(
                (h) =>
                  (!cost || cost === h.cost) &&
                  (!tag || h.tags.includes(tag)) &&
                  [h.name, h.skill, ...h.tags].join(" ").includes(query.trim()),
              )
              .map((h) => (
                <button
                  key={h.name}
                  disabled={!!film || busy}
                  className={brush === h.name ? "active" : ""}
                  onClick={() => setBrush(brush === h.name ? "" : h.name)}
                >
                  <div className="mini" style={{ color: costColors[h.cost] }}>
                    <img src={avatar(h.name)} alt="" />
                    <i>{h.cost}</i>
                  </div>
                  <span>
                    {h.name}
                    <small
                      className={spells.includes(h.name) ? "cyan" : "rose"}
                    >
                      {h.skill} · {spells.includes(h.name) ? "部分" : "缺失"}
                    </small>
                    <small>{h.tags.join(" · ")}</small>
                  </span>
                  {spells.includes(h.name) && <em>✦</em>}
                </button>
              ))}
          </div>
        </section>
        <div className="center">
          <section className="arena">
            {[b, a].map((side, i) => (
              <div
                key={i}
                className={"team " + (i ? "cyan" : "rose")}
                style={{ order: i * 2 }}
              >
                <strong>
                  {i ? "蓝方" : "红方"}　
                  {frame
                    ? frame.units.filter((u) => u.hp && u.side === !!i).length
                    : side.members.length}{" "}
                  人
                </strong>
                　{side.cost} 金
                <span>
                  {side.tags
                    .filter((t) => t.level)
                    .map(
                      (t) =>
                        t.name +
                        " " +
                        t.n +
                        (supported.includes(t.name) ? "✦" : ""),
                    )
                    .join("　") || "无已激活羁绊"}
                </span>
              </div>
            ))}
            <svg
              viewBox="0 0 750 724"
              className="board"
              style={{ order: 1 }}
              onDragOver={(e) => e.preventDefault()}
              aria-label="双方站位"
            >
              {cells.map((p) => {
                const r = Math.floor(p / 7),
                  x = 50 + (p % 7) * 100 + (r % 2) * 50,
                  y = 59 + r * 86.6;
                const u = (frame?.units || units).find(
                  (o) => o.hp && o.p === p,
                );
                const color = (u ? u.side : blue(p)) ? "#58dece" : "#fc9289";
                return (
                  <g
                    key={p}
                    transform={"translate(" + x + " " + y + ")"}
                    data-cell={p}
                    style={{ color }}
                    onClick={() => place(p)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (drag.current !== null) place(p, drag.current);
                      drag.current = null;
                    }}
                  >
                    <polygon
                      points="0,-55 47,-27 47,27 0,55 -47,27 -47,-27"
                      fill={u ? "currentColor" : "#172635"}
                      fillOpacity={u?.id !== undefined ? 0.22 : 1}
                      stroke={
                        pos === p && !film
                          ? "#ffda88"
                          : u
                            ? "currentColor"
                            : "#304155"
                      }
                      strokeWidth={pos === p && !film ? 4 : 1.5}
                    />
                    {u ? (
                      <>
                        <title>
                          {u.name} · {u.hp}/{u.cap} · {u.items.join(" ")}
                        </title>
                        <foreignObject x="-48" y="-50" width="96" height="100">
                          {playing &&
                            film &&
                            tick > 0 &&
                            (() => {
                              const prev = film.frames[tick - 1].units.find(
                                (a) => a.id === u.id,
                              );
                              if (!prev || prev.p === p) return null;
                              const [ox, oy] = point(prev.p);
                              return (
                                <animateTransform
                                  key={tick}
                                  attributeName="transform"
                                  type="translate"
                                  from={ox - x + " " + (oy - y)}
                                  to="0 0"
                                  dur={0.21 / speed + "s"}
                                />
                              );
                            })()}
                          <div
                            className="token"
                            draggable={!film}
                            onDragStart={(e) => {
                              drag.current = p;
                              e.dataTransfer.setData("text/plain", String(p));
                            }}
                            onDragEnd={() => (drag.current = null)}
                          >
                            <img
                              className="face"
                              src={avatar(u.name)}
                              draggable={false}
                              alt=""
                            />
                            <strong>
                              {film && u.stun > tick
                                ? "眩晕"
                                : film && u.slow > tick
                                  ? "减速"
                                  : film && u.weak > tick
                                    ? "弱化"
                                    : "★".repeat(u.star)}
                            </strong>
                            <span>{u.name.slice(0, 4)}</span>
                            <div className="equipment">
                              {u.items.map((n, i) => (
                                <img
                                  key={i}
                                  title={n}
                                  alt={n}
                                  src={gear(n)}
                                  draggable={false}
                                />
                              ))}
                            </div>
                          </div>
                        </foreignObject>
                        <g pointerEvents="none">
                          <rect
                            x="-34"
                            y="-42"
                            width="68"
                            height="12"
                            rx="3"
                            fill="#020913"
                          />
                          <rect
                            x="-32"
                            y="-40"
                            width={
                              (64 * u.hp) / Math.max(u.cap, u.hp + u.shield)
                            }
                            height="5"
                            fill={color}
                          />
                          {u.shield > 0 && (
                            <rect
                              x={
                                -32 +
                                (64 * u.hp) / Math.max(u.cap, u.hp + u.shield)
                              }
                              y="-40"
                              width={
                                (64 * u.shield) /
                                Math.max(u.cap, u.hp + u.shield)
                              }
                              height="5"
                              fill="white"
                            />
                          )}
                          <rect
                            x="-32"
                            y="-34"
                            width={(64 * u.mp) / (u.max || 1)}
                            height="2.8"
                            fill="#7da6ff"
                          />
                        </g>
                      </>
                    ) : (
                      <circle r="2.5" fill="#42586d" />
                    )}
                  </g>
                );
              })}
              {film && fx && (
                <Overlay
                  frames={film.frames}
                  tick={tick}
                  playing={playing}
                  speed={speed}
                />
              )}
            </svg>
          </section>
          <section className="controls">
            <label className="toggle fx">
              <input
                type="checkbox"
                checked={fx}
                onChange={(e) => setFx(e.target.checked)}
              />
              战斗特效
            </label>
            <small>
              实验模型 · {units.length - unknown.length}/{units.length}{" "}
              枚有技能估算 · 未经实战验证
            </small>
            {film ? (
              <>
                <div className="line">
                  <strong>
                    {tick === last
                      ? film.winner === "平"
                        ? "平局"
                        : film.winner + "方胜利"
                      : "回放"}
                  </strong>
                  <span>{(tick / 4).toFixed(2)} s</span>
                  <input
                    aria-label="时间轴"
                    className="grow min-w-0"
                    type="range"
                    min="0"
                    max={last}
                    value={tick}
                    onChange={(e) => {
                      play(false);
                      seek(+e.target.value);
                    }}
                  />
                </div>
                <div className="line mt-2">
                  <button
                    onClick={() => {
                      play(false);
                      seek(Math.max(0, tick - 1));
                    }}
                  >
                    上一步
                  </button>
                  <button
                    className="primary grow"
                    onClick={() => {
                      if (tick === last) seek(0);
                      play(!playing);
                    }}
                  >
                    {playing ? "暂停" : tick === last ? "重播" : "继续"}
                  </button>
                  <button
                    onClick={() => {
                      play(false);
                      seek(Math.min(last, tick + 1));
                    }}
                  >
                    下一步
                  </button>
                  <select
                    aria-label="倍速"
                    value={speed}
                    onChange={(e) => rate(+e.target.value)}
                  >
                    {[0.5, 1, 2, 4].map((n) => (
                      <option key={n} value={n}>
                        {n}×
                      </option>
                    ))}
                  </select>
                  <button onClick={edit}>布阵</button>
                </div>
              </>
            ) : (
              <>
                <p>
                  {brush
                    ? "点击目标格放置 " + brush + "，已有棋子将被替换"
                    : "点击左侧棋子后选格放置。拖动交换，或点棋子再点空格移动。"}
                </p>
                <div className="line flex-wrap">
                  <button
                    className="primary grow"
                    disabled={
                      !ready || busy || (!!unknown.length && !experiment)
                    }
                    onClick={start}
                  >
                    ▶　单局推演
                  </button>
                  <input
                    aria-label="批量次数"
                    type="number"
                    min="1"
                    max="10000"
                    list="counts"
                    value={count || ""}
                    onChange={(e) => setCount(+e.target.value)}
                  />
                  <datalist id="counts">
                    <option>100</option>
                    <option>1000</option>
                  </datalist>
                  <button
                    disabled={!ready || (!busy && !experiment)}
                    onClick={busy ? stop : compute}
                  >
                    {busy ? "取消 " + progress + "%" : "批量估算"}
                  </button>
                </div>
                {!ready && <p>双方至少各放置一名棋子。</p>}
                <label className="toggle">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={experiment}
                    onChange={(e) => {
                      allow(e.target.checked);
                      show([]);
                    }}
                  />
                  开启实验估算 · 接受模型缺口，结果仅用于比较
                </label>
                {unknown.length > 0 && (
                  <p className="rose">
                    以下棋子缺少技能，默认暂停推演。勾选实验估算后仅普攻：
                    {unknown.map((u) => u.name).join("、")}
                  </p>
                )}
                {base && <Coverage plan={base} title="基准覆盖情况" />}
              </>
            )}
          </section>
        </div>
        <aside>
          {frame && <Ranking frame={frame} />}
          <section>
            <h2>
              棋子详情{" "}
              <small>{focus ? "格位 " + (focus.p + 1) : "未选中"}</small>
            </h2>
            {focus ? (
              <>
                <h3>
                  <img className="portrait" src={avatar(focus.name)} alt="" />
                  {focus.name}{" "}
                  <em>
                    {focus.estimate
                      ? "手填"
                      : spells.includes(focus.name)
                        ? "技能近似"
                        : "仅普攻"}
                  </em>
                </h3>
                <p className="cyan">
                  {focus.skill} · 资料 ID{" "}
                  {v.heroes.find((h) => h.name === focus.name)?.id}
                </p>
                <p>{focus.tags.join(" · ")}</p>
                <div className="line">
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      disabled={!!film || busy}
                      className={focus.star === n ? "active" : ""}
                      onClick={() => update({ ...focus, star: n })}
                    >
                      {n} 星
                    </button>
                  ))}
                  <button
                    disabled={!!film || busy}
                    onClick={() => {
                      change({
                        ...s,
                        units: s.units.filter((u) => u.p !== pos),
                      });
                      select(null);
                    }}
                  >
                    移除
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 my-3 text-sm">
                  {[
                    "生命 " + focus.cap,
                    "攻击 " + (focus.ad * focus.power).toFixed(1),
                    "攻速 " + focus.as.toFixed(2),
                    "射程 " + focus.range,
                    "护甲 " + (focus.armor + focus.guard),
                    "魔抗 " + (focus.mr + focus.guard),
                    "法力 " + focus.mp + "/" + focus.max,
                    "暴击 " + percent(focus.crit),
                  ].map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
                <Skill
                  key={[
                    focus.id,
                    focus.name,
                    s.version,
                    JSON.stringify(focus.estimate),
                  ].join("-")}
                  unit={focus}
                  update={update}
                  disabled={!!film || busy}
                />
                {focus.items.map((n, i) => (
                  <button
                    disabled={!!film || busy}
                    key={i}
                    onClick={() =>
                      update({
                        ...focus,
                        items: focus.items.filter((_, j) => j !== i),
                      })
                    }
                  >
                    <img src={gear(n)} className="gear" alt="" />
                    {n} ×
                  </button>
                ))}
                <select
                  aria-label="添加装备"
                  className="w-full mt-2"
                  disabled={!!film || busy || focus.items.length >= 3}
                  value=""
                  onChange={(e) =>
                    update({
                      ...focus,
                      items: [...focus.items, e.target.value],
                    })
                  }
                >
                  <option value="">＋ 添加装备　{focus.items.length}/3</option>
                  {v.items.map((e) => (
                    <option key={e.name} value={e.name}>
                      {e.name}　
                      {Object.entries(e.stats)
                        .map(([k, x]) => k + "+" + x)
                        .join(" ")}{" "}
                      {e.recipe.join("+")}
                    </option>
                  ))}
                </select>
                <details className="mt-2">
                  <summary>图标选装</summary>
                  <div className="equip-grid">
                    {v.items.map((e) => (
                      <button
                        title={e.name}
                        aria-label={"装备" + e.name}
                        key={e.name}
                        disabled={!!film || busy || focus.items.length >= 3}
                        onClick={() =>
                          update({ ...focus, items: [...focus.items, e.name] })
                        }
                      >
                        <img alt="" src={gear(e.name)} />
                        {e.name}
                      </button>
                    ))}
                  </div>
                </details>
              </>
            ) : (
              <p>点击棋盘上的棋子查看属性。</p>
            )}
          </section>
          <section>
            <h2>
              模型覆盖 <em>近似估算</em>
            </h2>
            <Coverage plan={s} title="当前阵容" />
            <p>✦ 表示部分实现。未计强化、赛季特殊机制和完整弹道。</p>
            <details>
              <summary>双方羁绊与数据来源</summary>
              {[a, b].map((side, i) => (
                <p key={i}>
                  {i ? "红" : "蓝"}　
                  {side.tags
                    .map(
                      (t) =>
                        t.name +
                        " " +
                        t.n +
                        (t.threshold ? "/" + t.threshold : ""),
                    )
                    .join("　")}
                </p>
              ))}
              <p>装备被动近似　{passiveItems.join("、")}。</p>
              <p>
                技能近似　{spells.join("、")}。职业近似　{supported.join("、")}
                。阿卡丽分为两个可显示形态，未校验同池可用性。
              </p>
              <a
                href="https://game.gtimg.cn/images/lol/act/jkzlk/js/config/versiondataconfig.js"
                target="_blank"
                rel="noreferrer"
              >
                腾讯资料索引 ↗
              </a>
              　2026-12-24
            </details>
          </section>
          <section>
            <h2>方案管理</h2>
            <div className="line flex-wrap">
              <button
                onClick={() =>
                  change({
                    ...s,
                    units: [
                      ...s.units.filter((u) => blue(u.p)),
                      ...s.units
                        .filter((u) => blue(u.p))
                        .map((u) => ({ ...u, p: 55 - u.p })),
                    ],
                  })
                }
              >
                蓝镜像至红
              </button>
              <button onClick={() => change({ ...s, units: [] })}>清空</button>
              <button onClick={() => change(example)}>示例</button>
            </div>
            <div className="line my-2">
              <input
                aria-label="存档名"
                className="min-w-0 w-full"
                value={title}
                list="slots"
                onChange={(e) => nameSlot(e.target.value)}
              />
              <datalist id="slots">
                {slots.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </datalist>
              <button onClick={() => save()}>保存</button>
              <button onClick={() => save(true)}>读取</button>
            </div>
            <div className="line flex-wrap">
              种子
              <input
                type="number"
                aria-label="随机种子"
                value={s.seed}
                onChange={(e) => change({ ...s, seed: +e.target.value })}
              />
              <button
                disabled={!ready || busy}
                onClick={() => {
                  pin(base ? undefined : s);
                  allow(false);
                  show([]);
                }}
              >
                {base ? "取消基准" : "固定基准"}
              </button>
            </div>
            <p>
              {base
                ? "基准已锁定 · " + base.version + "，修改后批量估算可对比"
                : "固定当前阵容后，可用同组种子比较改动。"}
            </p>
          </section>
        </aside>
      </div>
      <section className="results">
        <h2>
          实验对局报告 <small>模型结果不代表实际排位胜率</small>
        </h2>
        {stats.map((r, i) => (
          <div key={i} className="my-3">
            <strong>
              {i ? "基准" : "当前"}　蓝 {percent(r.wins / r.n)}　红{" "}
              {percent(r.loss / r.n)}　平{" "}
              {percent((r.n - r.wins - r.loss) / r.n)}
            </strong>
            <div className="bar">
              <div style={{ width: percent(r.wins / r.n) }} />
              <div style={{ width: percent(r.loss / r.n) }} />
            </div>
            <small>
              {r.n} 局 · 蓝方 95% 区间{" "}
              {interval(r.wins, r.n).map(percent).join(" – ")} · 红方{" "}
              {interval(r.loss, r.n).map(percent).join(" – ")} · 平均{" "}
              {r.time.toFixed(2)} 秒 · 存活 {r.left.toFixed(2)} 人
            </small>
          </div>
        ))}
        {stats[1] && (
          <em>
            蓝方相对基准变化　
            {(((stats[0].wins - stats[1].wins) * 100) / stats[0].n).toFixed(
              2,
            )}{" "}
            个百分点
          </em>
        )}
        {film && (
          <>
            <label className="toggle">
              <input
                type="checkbox"
                checked={skillOnly}
                onChange={(e) => setSkillOnly(e.target.checked)}
              />
              隐藏普攻记录
            </label>
            <div className="events">
              {film.frames
                .slice(0, tick + 1)
                .reverse()
                .flatMap((f) =>
                  f.events
                    .filter((x) => !skillOnly || !x.includes("普攻"))
                    .map((x, i) => (
                      <div key={f.t + "-" + i}>
                        {(f.t / 4).toFixed(2)}s　{x}
                      </div>
                    )),
                )}
            </div>
          </>
        )}
        {rows.length ? (
          <div style={{ overflowX: "auto" }}>
            <table style={{ minWidth: 620 }}>
              <thead>
                <tr>
                  {[
                    "初始格 · 棋子",
                    "输出",
                    "承伤",
                    "治疗",
                    "存活秒",
                    "施法/触发",
                    "技能伤害",
                    "发放护盾",
                    "吸收",
                  ].map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...rows]
                  .sort((x, y) => y.dmg - x.dmg)
                  .map((u) => (
                    <tr key={u.p}>
                      <td className={blue(u.p) ? "cyan" : "rose"}>
                        {u.p + 1} · {u.name}
                      </td>
                      {[
                        u.dmg,
                        u.taken,
                        u.heal,
                        u.life,
                        u.casts,
                        u.skillDmg,
                        u.shieldGiven,
                        u.absorbed,
                      ].map((n, i) => (
                        <td key={i}>{n.toFixed(i === 3 ? 2 : 0)}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            单局推演显示逐步事件，批量估算显示当前阵容的平均表现。置信区间仅反映抽样误差。
          </p>
        )}
      </section>
      <Research s={s} base={base} stats={stats} />
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
