import InlineWorker from "./calibration.ts?worker&inline";
import { gaps } from "./model";
import { useState } from "react";
import type { Plan } from "./model";
import type { Stats } from "./batch";
function download(data: unknown, file: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  link.download = file + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function Research({
  s,
  base,
  stats,
}: {
  s: Plan;
  base?: Plan;
  stats: Stats[];
}) {
  const [note, set] = useState("尚未导入实战记录，模型未经实战校准。");
  const [busy, lock] = useState(false);
  return (
    <section className="mt-3">
      <h2>
        实战偏差检查 <small>仅在本机处理</small>
      </h2>
      <div className="line flex-wrap">
        {stats.length > 0 && (
          <button
            onClick={() =>
              download(
                {
                  model: "0.2.0",
                  experimental: true,
                  warning: "未经实战校准，仅用于模型比较",
                  coverage: base ? [gaps(s), gaps(base)] : [gaps(s)],
                  plans: base ? [s, { ...base, seed: s.seed }] : [s],
                  stats,
                },
                "jcc-report",
              )
            }
          >
            下载统计报告
          </button>
        )}
        <button
          onClick={() =>
            download(
              [{ plan: s, winner: "", seconds: null }],
              "jcc-observation",
            )
          }
        >
          下载当前阵容记录模板
        </button>
        <label className="btn">
          导入实战样本
          <input
            hidden
            disabled={busy}
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              lock(true);
              set("正在检查…");
              const w = new InlineWorker();
              function done(note: string) {
                set(note);
                lock(false);
                w.terminate();
              }
              const fail = () =>
                done("文件无效，请按模板填写双方阵容、胜方和时长。");
              w.onerror = fail;
              w.onmessage = ({ data: r }) =>
                r
                  ? done(
                      r.n +
                        " 条样本 · 蓝胜 Brier 分数 " +
                        r.brier.toFixed(3) +
                        " · 时长平均绝对误差 " +
                        r.error.toFixed(2) +
                        " 秒",
                    )
                  : fail();
              try {
                if (f.size > 1500000) throw Error();
                w.postMessage(JSON.parse(await f.text()));
              } catch {
                fail();
              }
            }}
          />
        </label>
      </div>
      <p>{note}</p>
      <small>
        在模板中填写实战 winner（蓝、红或平）及 seconds（秒），每份文件 1–100
        条。每条独立推演 100 局，分数越低越好。报告只度量偏差，不自动调整模型。
      </small>
    </section>
  );
}
