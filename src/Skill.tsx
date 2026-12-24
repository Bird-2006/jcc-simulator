import { useState } from "react";
import {
  profiles,
  fields,
  empty,
  validEstimate,
  type Estimate,
} from "./profiles";
import { gaps, type Unit, type Plan } from "./model";
export function Coverage({ plan, title }: { plan: Plan; title: string }) {
  const g = gaps(plan);
  return (
    <div className="coverage">
      <strong>{title}</strong>
      <p>缺少技能　{g.missing.join("、") || "无"}</p>
      {g.manual.length > 0 && <p>手填模型　{g.manual.join("、")}</p>}
      {g.items.length > 0 && <p>仅计面板　{g.items.join("、")}</p>}
      {g.traits.length > 0 && <p>仅计人数　{g.traits.join("、")}</p>}
    </div>
  );
}
export function Skill({
  unit,
  update,
  disabled,
}: {
  unit: Unit;
  update: (u: Unit) => void;
  disabled: boolean;
}) {
  const [e, set] = useState<Estimate>(unit.estimate || empty);
  return (
    <div className="skill">
      <strong>
        {unit.estimate
          ? "手填技能 · 固定基值"
          : profiles[unit.name]
            ? "技能模型 · 部分实现"
            : "未建模 · 仅普攻"}
      </strong>
      <p>
        {unit.estimate
          ? "下方参数替代内置主动与被动，升星后请重新核对。"
          : profiles[unit.name] || "有实测参数时可在下方设置。"}
      </p>
      <details>
        <summary>编辑技能估算参数</summary>
        <p>
          每段伤害应用物理或法术加成，范围以目标为中心。自疗和护盾各触发一次，按法术加成缩放。无蓝条时按
          100 法力估算。仅作用于当前棋子。
        </p>
        <fieldset disabled={disabled} className="grid grid-cols-2 gap-2">
          {(Object.keys(fields) as (keyof Estimate)[]).map((k) => (
            <label key={k}>
              {fields[k]}
              <input
                type="number"
                min={k === "hits" ? 1 : 0}
                step={["stun", "seconds"].includes(k) ? 0.25 : 1}
                value={e[k]}
                onChange={(ev) => set({ ...e, [k]: Number(ev.target.value) })}
              />
            </label>
          ))}
        </fieldset>
        <p>
          段数 1–10，半径 0–3，时间以 0.25 秒为单位，最多 15
          秒。未应用的编辑会在切换棋子时丢失。
        </p>
        <button
          disabled={disabled || !validEstimate(e)}
          onClick={() => update({ ...unit, estimate: e })}
        >
          应用参数
        </button>
        {unit.estimate && (
          <button
            disabled={disabled}
            onClick={() => update({ ...unit, estimate: undefined })}
          >
            恢复默认
          </button>
        )}
      </details>
    </div>
  );
}
