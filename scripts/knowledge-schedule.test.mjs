import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chunkText, evaluateOutput, searchChunks, tokenize } from "../src/lib/make/knowledge.ts";
import { isScheduleDue } from "../src/lib/make/schedule.ts";

describe("knowledge helpers", () => {
  it("tokenizes lowercase alphanumeric terms, deduped", () => {
    assert.deepEqual(tokenize("Lead, LEAD analysis! x 42"), ["lead", "analysis", "42"]);
  });

  it("chunks long text with overlap, short text as one chunk", () => {
    assert.deepEqual(chunkText("hello world"), ["hello world"]);
    const chunks = chunkText("a ".repeat(600), 200, 50);
    assert.ok(chunks.length > 3);
    assert.ok(chunks.every((chunk) => chunk.length <= 200));
  });

  it("ranks the matching chunk first and respects the limit", () => {
    const hits = searchChunks("qualified enterprise lead pricing", [
      "lunch menus and office hours",
      "This enterprise lead asked about pricing and qualification",
      "random notes about gardening",
    ], 2);
    assert.equal(hits[0].index, 1);
    assert.ok(hits.length <= 2);
    assert.deepEqual(searchChunks("zzzqqq", ["nothing here"]), []);
  });

  it("evaluates output checks and scores them", () => {
    const result = evaluateOutput("Hello Ada, your invoice is ready", '{"contains":"Ada","notContains":"refund","minLength":5}');
    assert.equal(result.pass, true);
    assert.equal(result.score, 1);
    const failing = evaluateOutput('{"name":"Ada"}', { requiredKeys: ["name", "email"], regex: "^\\{" });
    assert.equal(failing.pass, false);
    assert.equal(failing.checks.filter((check) => check.pass).length, 2);
  });
});

describe("isScheduleDue", () => {
  const now = new Date("2026-12-10T09:30:00");

  it("never runs on-demand schedules or before first stamp", () => {
    assert.equal(isScheduleDue({ type: "on-demand" }, "2026-12-10T08:00:00", now), false);
    assert.equal(isScheduleDue({ type: "interval", minutes: 15 }, undefined, now), false);
  });

  it("runs interval schedules after the elapsed minutes", () => {
    assert.equal(isScheduleDue({ type: "interval", minutes: 15 }, "2026-12-10T09:10:00", now), true);
    assert.equal(isScheduleDue({ type: "interval", minutes: 15 }, "2026-12-10T09:20:00", now), false);
  });

  it("runs daily/weekly once per day at the configured hour", () => {
    assert.equal(isScheduleDue({ type: "daily", hour: 9 }, "2026-12-09T09:05:00", now), true);
    assert.equal(isScheduleDue({ type: "daily", hour: 9 }, "2026-12-10T09:05:00", now), false);
    assert.equal(isScheduleDue({ type: "daily", hour: 8 }, "2026-12-09T09:05:00", now), false);
    const thursday = new Date("2026-12-10T09:30:00");
    assert.equal(isScheduleDue({ type: "weekly", weekday: thursday.getDay(), hour: 9 }, "2026-12-09T09:05:00", thursday), true);
  });
});
