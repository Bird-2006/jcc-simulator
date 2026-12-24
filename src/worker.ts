import { batch } from "./batch";
self.onmessage = ({ data: { plans, n } }) => {
  const results = plans.map((s: Parameters<typeof batch>[0], j: number) =>
    batch(s, n, (i) =>
      self.postMessage({
        progress: Math.floor((100 * (i + j * n)) / (n * plans.length)),
      }),
    ),
  );
  self.postMessage({ results });
};
