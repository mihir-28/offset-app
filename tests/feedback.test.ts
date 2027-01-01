import assert from "node:assert/strict";
import test from "node:test";
import { describeSystem, githubFormUrl } from "../src/lib/feedback";

test("the device is named from what the browser says, and nothing more", () => {
  const cases: [string, string][] = [
    ["Mozilla/5.0 (Linux; Android 15; RMX3840 Build/UKQ1.230924.001; wv) AppleWebKit/537.36 Version/4.0 Chrome/150.0 Mobile Safari/537.36", "Android 15, RMX3840"],
    ["Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/150.0.0.0 Mobile Safari/537.36", "Chrome on Android"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/150.0 Safari/537.36 Edg/150.0", "Edge on Windows"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 20_0 like Mac OS X) AppleWebKit/605.1 Version/20.0 Mobile/15E148 Safari/604.1", "Safari on iOS"],
    ["", "A browser"],
  ];
  for (const [agent, expected] of cases) assert.equal(describeSystem(agent), expected);
});

test("the GitHub form is filled in, whatever people type", () => {
  const url = new URL(githubFormUrl("https://github.com/a/b", { id: "x", kind: "idea", area: "bills", title: "A & B #1?", what: "line 1\nline 2 ₹", about: { version: "2.1.0", where: "Website", system: "Edge on Windows" } }));
  assert.equal(url.pathname, "/a/b/issues/new");
  assert.deepEqual(Object.fromEntries(url.searchParams), { template: "idea.yml", title: "A & B #1?", what: "line 1\nline 2 ₹", about: "Offset 2.1.0, Website, Edge on Windows" });
});
