import { openDB } from "idb";
import { useEffect, useState } from "react";
import catalog from "./19.19.4.json";
export const localArt = new Map<string, string>();
const library = () =>
  openDB("jcc-local-images", 1, {
    upgrade(db) {
      db.createObjectStore("art");
    },
  });
export function Art({ refresh }: { refresh: () => void }) {
  const [status, set] = useState(""),
    [saving, lock] = useState(false);
  useEffect(() => {
    library()
      .then(async (db) => {
        const images = await db.get("art", "images");
        if (images) for (const [k, v] of images) localArt.set(k, v);
        refresh();
      })
      .catch(() => set("本地图片存储不可用"));
  }, []);
  async function save(files: File[]) {
    lock(true);
    try {
      const next = files.length ? new Map(localArt) : new Map<string, string>();
      let n = 0;
      for (const file of files) {
        const key = file.name.replace(/\.(png|jpe?g|webp)$/i, "");
        if (
          file.size > 5 * 1024 * 1024 ||
          !["image/png", "image/webp", "image/jpeg"].includes(file.type) ||
          ![...catalog.heroes, ...catalog.items].some((x) => x.name === key)
        )
          continue;
        try {
          const img = await createImageBitmap(file, {
            resizeWidth: 160,
            resizeHeight: 160,
          });
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 160;
          canvas.getContext("2d")!.drawImage(img, 0, 0);
          img.close();
          next.set(key, canvas.toDataURL("image/webp", 0.91));
          n++;
        } catch {
          continue;
        }
      }
      const db = await library();
      await db.put("art", next, "images");
      localArt.clear();
      next.forEach((v, k) => localArt.set(k, v));
      refresh();
      set(
        files.length
          ? "导入 " + n + " 张，跳过 " + (files.length - n) + " 张"
          : "已恢复内置图标",
      );
    } catch {
      set("存储失败，请检查浏览器权限或可用空间");
    } finally {
      lock(false);
    }
  }
  return (
    <details className="art">
      <summary>本地头像与装备图标 · {localArt.size} 张</summary>
      <p>
        默认使用原创面具头像与装备符号。可选择有权使用的方形图片，按名称匹配，例如「吉格斯.png」「反曲之弓.webp」。支持
        PNG、JPG、WebP，每张最多 5
        MB。同名替换，仅保存在本浏览器，不随阵容导出。
      </p>
      <label className="btn">
        选择图片
        <input
          type="file"
          multiple
          hidden
          disabled={saving}
          accept="image/png,image/webp,image/jpeg"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) void save(files);
          }}
        />
      </label>
      <button
        disabled={saving || !localArt.size}
        onClick={() => {
          if (confirm("移除本浏览器已导入的全部头像和装备图标？"))
            void save([]);
        }}
      >
        恢复内置图标
      </button>
      <small role="status">{saving ? "处理中…" : status}</small>
    </details>
  );
}
