// Runs the relay against a pretend GitHub and a pretend store: node --test relay/test.mjs
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync, randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";
import relay from "./worker.js";

const pair = generateKeyPairSync("rsa", { modulusLength: 2048 });
const key = (type) => pair.privateKey.export({ type, format: "pem" });
const SITE = "https://offset.test";
let env, asked, broken;

class Store extends Map {
  async get(name, kind) { const v = super.get(name); return v === undefined ? null : kind === "json" ? JSON.parse(v) : v; }
  async put(name, value) { super.set(name, value); }
}
const report = (more = {}) => ({ id: randomUUID(), kind: "problem", area: "bills", title: "It broke", what: "I tapped and nothing happened.", about: { version: "2.1.0", where: "Android app", system: "Android 15, Pixel 9" }, ...more });
const ask = (body, { ip = "192.0.2.1", origin = SITE, method = "POST", path = "/report" } = {}) => relay.fetch(new Request(`https://relay.test${path}`, {
  method, headers: { "cf-connecting-ip": ip, "content-type": "application/json", ...(origin && { origin }) }, ...(method === "POST" && { body: typeof body === "string" ? body : JSON.stringify(body) }),
}), env);
const send = async (body, options) => { const answer = await ask(body, options); return { status: answer.status, ...(await answer.json()) }; };
const issues = () => asked.filter((a) => a.path.endsWith("/issues")).map((a) => a.body);

beforeEach(() => {
  env = { STORE: new Store(), APP_ID: "123", PRIVATE_KEY: key("pkcs1"), REPO: "someone/thing", ORIGINS: `${SITE} https://localhost` };
  asked = [];
  broken = false;
  console.error = () => {};
  globalThis.fetch = async (url, { headers, body }) => {
    const path = new URL(url).pathname, pass = headers.authorization.slice(7);
    assert.equal(new URL(url).host, "api.github.com");
    asked.push({ path, body: body && JSON.parse(body) });
    if (path === "/repos/someone/thing/issues") {
      assert.equal(pass, "one-hour-key");
      return broken ? new Response("no", { status: 500 }) : Response.json({ number: 12, html_url: "https://github.com/someone/thing/issues/12" }, { status: 201 });
    }
    const [head, claims, signature] = pass.split(".");
    assert(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(pair.publicKey, signature, "base64url"), "signed by the app");
    return Response.json(path.endsWith("/installation") ? { id: 77 } : { token: "one-hour-key" });
  };
});

test("feedback becomes an issue, with a key for that and nothing else", async () => {
  assert.deepEqual(await send(report()), { status: 201, number: 12, url: "https://github.com/someone/thing/issues/12" });
  assert.deepEqual(asked.find((a) => a.path.endsWith("/access_tokens")).body, { repositories: ["thing"], permissions: { issues: "write" } });
  const [{ title, body, labels }] = issues();
  assert.equal(title, "It broke");
  assert.deepEqual(labels, ["from the app", "bug", "bills"]);
  assert.match(body, /^I tapped and nothing happened\.\n\n- \*\*Offset:\*\* 2\.1\.0\n- \*\*Where:\*\* Android app\n- \*\*System:\*\* Android 15, Pixel 9\n\n_Sent from Offset\._$/);
});
test("either kind of key works", async () => {
  env.PRIVATE_KEY = key("pkcs8");
  assert.equal((await send(report())).status, 201);
});
test("nobody can choose labels that aren't on the list", async () => {
  for (const [kind, area] of [["idea", "signin"], ["problem", "other"], ["problem", "toString"], ["wontfix", "bills"], [5, {}]]) await send(report({ kind, area }), { ip: `${kind}${area}` });
  assert.deepEqual(issues().map((i) => i.labels.slice(1)), [["enhancement", "sign-in"], ["bug"], ["bug"], ["bills"], []]);
});
test("what a stranger writes can't mention people, link issues or draw anything", async () => {
  await send(report({ title: "a\nb\u202e  c", what: "@octocat see #1 ![x](http://e.test/i.png) <img src=x>\n# Big" }));
  const [{ title, body }] = issues();
  assert.equal(title, "a b c");
  assert(!body.includes("@octocat") && body.includes("\\#1") && body.includes("\\!\\[x\\]") && body.includes("\\<img") && body.includes("\n\\# Big"));
});
test("only Offset's own addresses get an answer a browser will accept", async () => {
  for (const origin of [SITE, "https://localhost"]) {
    const check = await ask(null, { method: "OPTIONS", origin });
    assert.deepEqual([check.status, check.headers.get("access-control-allow-origin")], [204, origin]);
    assert.equal((await ask(report(), { origin })).headers.get("access-control-allow-origin"), origin);
  }
  for (const origin of ["https://evil.test", "https://offset.test.evil.test", ""]) {
    const answer = await ask(report(), { origin });
    assert.deepEqual([answer.status, answer.headers.get("access-control-allow-origin")], [403, null]);
  }
  assert.equal(issues().length, 2);
});
test("empty, broken and huge feedback is refused", async () => {
  for (const bad of ["", "nonsense", "null", "[]", { ...report(), title: " " }, { ...report(), what: 5 }, { ...report(), id: "../x" }]) assert.equal((await send(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await send("x".repeat(20_001))).status, 413);
  assert.equal(asked.length, 0);
});
test("sending the same feedback twice makes one issue", async () => {
  const one = report();
  assert.deepEqual(await send(one), await send(one));
  assert.equal(issues().length, 1);
});
test("nobody can flood it, and other people can still send", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await send(report())).status, 201);
  assert.equal((await send(report())).status, 429);
  assert.equal((await send(report(), { ip: "192.0.2.2" })).status, 201);
  for (let i = 0; i < 80; i++) await send(report(), { ip: `198.51.100.${i}` });
  assert.equal(issues().length, 60);
  assert(![...env.STORE.keys()].some((name) => name.includes("192.0.2")), "addresses aren't stored");
});
test("when GitHub is down it says so, and works on trying again", async () => {
  broken = true;
  const one = report(), answer = await send(one);
  assert.equal(answer.status, 502);
  assert(!answer.message.includes("GitHub"));
  broken = false;
  assert.equal((await send(one)).status, 201);
});
test("everything else is a dead end", async () => {
  assert.equal((await ask(null, { method: "GET" })).status, 404);
  assert.equal((await ask(report(), { path: "/" })).status, 404);
});
