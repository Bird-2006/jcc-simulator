import { check } from "./check";
self.onmessage = ({ data }) => {
  try {
    self.postMessage(check(data));
  } catch {
    self.postMessage(null);
  }
};
