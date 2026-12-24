import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync("dist/" + file, "utf8");
const html = read("index.html")
  .replace(
    /<script [^>]*src="\/([^"]+)"[^>]*><\/script>/,
    (_, file) =>
      '<script type="module">' +
      read(file).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link [^>]*href="\/([^"]+\.css)"[^>]*>/,
    (_, file) => "<style>" + read(file) + "</style>",
  );
if (
  html.includes('src="/assets') ||
  !html.includes("<style>") ||
  !html.includes('<script type="module">')
)
  throw Error("无法内联构建资源");
writeFileSync("dist/JCC.html", html);
