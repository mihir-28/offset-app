import assert from "node:assert/strict";
import test from "node:test";
import { buildAppLink, readAppLink } from "../src/lib/email-link";

const site = "https://offset-app.mihirnagda.in";
const link = `${site}/login?from=app&apiKey=k&mode=signIn&oobCode=a%2Bb%26c&lang=en`;

test("a sign-in link survives the trip from the browser to the app", () => {
  const intent = buildAppLink(link);
  assert.match(intent, /;package=com\.afterthought\.offset;/);
  // Android rebuilds the address from the intent's scheme and path.
  const received = intent.replace("intent://", "com.afterthought.offset://").split("#Intent")[0];
  assert.equal(readAppLink(received, site), link);
});

test("the app ignores addresses that are not ours", () => {
  const wrap = (value: string) => `com.afterthought.offset://login?link=${encodeURIComponent(value)}`;
  assert.equal(readAppLink(wrap("https://evil.example/login?mode=signIn&oobCode=x"), site), null);
  assert.equal(readAppLink(wrap("javascript:alert(1)"), site), null);
  assert.equal(readAppLink(`${site}/add`, site), null);
  assert.equal(readAppLink("com.afterthought.offset://login", site), null);
  assert.equal(readAppLink("nonsense", site), null);
});
