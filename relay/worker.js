// Turns feedback sent from Offset into an issue on GitHub, so people don't need a GitHub account.
// It runs on Cloudflare Workers. Only the relay holds the key, and the key can only touch issues in one repository.
//
//   POST /report     {id, kind, area, title, what, about: {version, where, system}}  ->  {number, url}
//
// Adapted from the relay in github.com/mihir-28/scoot. docs/feedback.md says how to set it up.

const LIMIT = { body: 20_000, title: 120, what: 4000, about: 80, hourly: 5, daily: 60 };
const LABELS = { problem: "bug", idea: "enhancement" };
const AREAS = { bills: "bills", adding: "adding purchases", reminders: "reminders", signin: "sign-in", sharing: "sharing" };
const HOUR = 3600, DAY = 24 * HOUR;

class Refusal extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const relay = {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const known = env.ORIGINS.split(" ").includes(origin);
    const headers = { "cache-control": "no-store", vary: "origin", ...(known && { "access-control-allow-origin": origin }) };
    try {
      if (new URL(request.url).pathname !== "/report") throw new Refusal(404, "There is nothing here.");
      // Browsers stop other websites from sending feedback through people who visit them.
      if (!known) throw new Refusal(403, "Feedback can only be sent from Offset.");
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: { ...headers, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
      }
      if (request.method !== "POST") throw new Refusal(404, "There is nothing here.");
      return Response.json(await report(request, env), { status: 201, headers });
    } catch (e) {
      if (!(e instanceof Refusal)) console.error(e);
      return Response.json({ message: e instanceof Refusal ? e.message : "Could not pass this on. Try again later." }, { status: e.status ?? 502, headers });
    }
  },
};
export default relay;

async function report(request, env) {
  const { id, labels, title, what, about } = read(await content(request));
  // Sent again because the answer got lost: give the same answer.
  const before = await env.STORE.get(`done:${id}`, "json");
  if (before) return before;
  await count(request, env);
  const issue = await createIssue(env, title, text(what, about), labels);
  const answer = { number: issue.number, url: issue.html_url };
  await env.STORE.put(`done:${id}`, JSON.stringify(answer), { expirationTtl: DAY });
  return answer;
}

// MARK: What was sent

async function content(request) {
  if (Number(request.headers.get("content-length")) > LIMIT.body) throw new Refusal(413, "That is too long.");
  const sent = await request.text();
  if (sent.length > LIMIT.body) throw new Refusal(413, "That is too long.");
  try { return JSON.parse(sent); } catch { throw new Refusal(400, "This could not be read."); }
}

function read(sent) {
  const line = (value, longest) => (typeof value === "string" ? value : "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim().slice(0, longest);
  const id = String(sent?.id ?? "");
  if (!/^[0-9A-Fa-f-]{36}$/.test(id)) throw new Refusal(400, "This could not be read.");
  // Only labels from these lists. Whatever else is sent is left out.
  const one = (list, key) => (Object.hasOwn(list, String(key)) ? [list[key]] : []);
  const labels = ["from the app", ...one(LABELS, sent.kind), ...one(AREAS, sent.area)];
  const title = line(sent.title, LIMIT.title);
  const what = (typeof sent.what === "string" ? sent.what : "").replace(/\r\n?/g, "\n").replace(/[^\P{Cc}\n\t]/gu, "").trim().slice(0, LIMIT.what);
  if (!title || !what) throw new Refusal(400, "Add a title and a few details.");
  const about = Object.fromEntries(["version", "where", "system"].map((key) => [key, line(sent.about?.[key], LIMIT.about)]));
  return { id: id.toLowerCase(), labels, title, what, about };
}

/// Written by a stranger, so nothing in it may act as Markdown, mention anyone or refer to other issues.
const plain = (s) => s.replace(/[\\`*_{}[\]()#+\-!|<>~&]/g, "\\$&").replace(/@/g, "@\u200b");

function text(what, about) {
  const rows = [["Offset", about.version], ["Where", about.where], ["System", about.system]].filter(([, value]) => value);
  return [plain(what), rows.map(([name, value]) => `- **${name}:** ${plain(value)}`).join("\n"), "_Sent from Offset._"].filter(Boolean).join("\n\n");
}

// MARK: Not too many

/// Roughly enough: the counts can lag a little, which is fine for keeping a flood out.
async function count(request, env) {
  const today = new Date().toISOString().slice(0, 10);
  // The address itself is never stored, only a mix of it that changes every day.
  const who = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encode(`${today} ${env.APP_ID} ${request.headers.get("cf-connecting-ip")}`)))).slice(0, 24);
  const [mine, all] = await Promise.all([`from:${who}`, `day:${today}`].map(async (key) => ({ key, n: Number(await env.STORE.get(key)) || 0 })));
  if (mine.n >= LIMIT.hourly) throw new Refusal(429, "That is a lot of feedback in a short time. Try again in an hour.");
  if (all.n >= LIMIT.daily) throw new Refusal(429, "Offset has had too much feedback today. Try again tomorrow.");
  await Promise.all([
    env.STORE.put(mine.key, String(mine.n + 1), { expirationTtl: HOUR }),
    env.STORE.put(all.key, String(all.n + 1), { expirationTtl: 2 * DAY }),
  ]);
}

// MARK: GitHub

async function github(path, token, method = "GET", content) {
  const answer = await fetch(`https://api.github.com${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "offset-feedback" },
    body: content && JSON.stringify(content),
  });
  if (!answer.ok) throw new Error(`GitHub said ${answer.status} to ${method} ${path}: ${(await answer.text()).slice(0, 300)}`);
  return answer.json();
}

async function createIssue(env, title, body, labels) {
  const pass = await appPass(env.APP_ID, env.PRIVATE_KEY);
  const { id } = await github(`/repos/${env.REPO}/installation`, pass);
  // A key for this one job: issues, in this one repository, for an hour at most.
  const { token } = await github(`/app/installations/${id}/access_tokens`, pass, "POST", { repositories: [env.REPO.split("/")[1]], permissions: { issues: "write" } });
  return github(`/repos/${env.REPO}/issues`, token, "POST", { title, body, labels });
}

/// Proves to GitHub that this is the app, for the next few minutes.
async function appPass(app, pem) {
  const now = Math.floor(Date.now() / 1000);
  const part = (value) => base64url(encode(JSON.stringify(value)));
  const claim = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iat: now - 60, exp: now + 540, iss: String(app) })}`;
  const key = await crypto.subtle.importKey("pkcs8", pkcs8(pem), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  return `${claim}.${base64url(new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encode(claim))))}`;
}

/// GitHub hands out keys in an older wrapping than Workers can open, so put the newer one around it.
function pkcs8(pem) {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\\n|\s/g, "")), (c) => c.charCodeAt(0));
  if (!pem.includes("BEGIN RSA PRIVATE KEY")) return der;
  const wrap = (tag, bytes) => {
    const n = bytes.length;
    const length = n < 128 ? [n] : n < 256 ? [0x81, n] : n < 65536 ? [0x82, n >> 8, n & 255] : [0x83, n >> 16, (n >> 8) & 255, n & 255];
    return Uint8Array.of(tag, ...length, ...bytes);
  };
  const rsa = [0x02, 0x01, 0x00, 0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
  return wrap(0x30, Uint8Array.of(...rsa, ...wrap(0x04, der)));
}

const encode = (s) => new TextEncoder().encode(s);
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
