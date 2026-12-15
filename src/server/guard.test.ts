import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allowRate, isWorkLineOperator, sameSiteWrite } from "./limits.ts";

describe("limits", () => {
  it("allows same-origin writes and refuses cross-site", () => {
    assert.equal(
      sameSiteWrite(new Request("http://127.0.0.1/api/sms", { headers: { "sec-fetch-site": "same-origin" } })),
      true,
    );
    assert.equal(
      sameSiteWrite(new Request("http://127.0.0.1/api/sms", { headers: { "sec-fetch-site": "cross-site" } })),
      false,
    );
    assert.equal(sameSiteWrite(new Request("http://127.0.0.1/api/sms")), false);
    assert.equal(
      sameSiteWrite(new Request("http://127.0.0.1/api/sms", { headers: { origin: "https://example.com" } })),
      true,
    );
  });

  it("only the private owner or a team admin may use the work line", () => {
    assert.equal(isWorkLineOperator({ kind: "person", appVisibility: "private" }), true);
    assert.equal(isWorkLineOperator({ kind: "person", appVisibility: "team", teamRole: "admin" }), true);
    assert.equal(isWorkLineOperator({ kind: "person", appVisibility: "team", teamRole: "member" }), false);
    assert.equal(isWorkLineOperator({ kind: "key", appVisibility: "public" }), false);
    assert.equal(isWorkLineOperator({ kind: "key", appVisibility: "private" }), false);
  });

  it("caps a burst", () => {
    const key = `test:${Date.now()}`;
    assert.equal(allowRate(key, 2, 60_000), true);
    assert.equal(allowRate(key, 2, 60_000), true);
    assert.equal(allowRate(key, 2, 60_000), false);
  });
});
