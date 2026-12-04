import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import { handle } from "../../server/assist";
import { applySuggestions, shareable } from "./assist";
import { EXPLAIN, isHelpRequest } from "./explain";
import { EMPTY, isSettled, setAnswer, withRecord } from "./intake";
import { problem, question, QUESTIONS } from "./questions";

const TODAY = "2026-12-03";
const body = { message: "my mom needs surgery", answers: withRecord(EMPTY, TODAY).answers, history: [], today: TODAY };
const post = (data: unknown, headers: Record<string, string> = {}) => new Request("http://x/api/assist", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(data) });
const fake = (out: unknown) =>
  new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify(out) }],
      finishReason: { unified: "stop", raw: "stop" },
      usage: { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } },
      warnings: [],
    }),
  });

describe("explaining questions", () => {
  it("has another wording for every question", () => {
    expect(QUESTIONS.filter((q) => !EXPLAIN[q.id])).toEqual([]);
  });
  it("tells a question from an answer", () => {
    for (const s of ["What does this mean?", "huh?", "why do you ask?", "I don't understand"]) expect(isHelpRequest(s)).toBe(true);
    for (const s of ["no", "My mom needs surgery.", "Sam Rivera"]) expect(isHelpRequest(s)).toBe(false);
  });
});

describe("dates in order", () => {
  const started = setAnswer(setAnswer(EMPTY, "schedule", "continuous"), "startDate", "2027-01-12");
  it("takes an end date on or after the start, never before", () => {
    const end = question("endDate")!;
    expect(problem(end, "2027-01-11", started.answers)).toMatch(/Jan 12, 2027 or later/);
    expect(problem(end, "2027-01-12", started.answers)).toBeUndefined();
    expect(applySuggestions(started, [{ id: "endDate", value: "2027-01-01", source: "said" }]).filled).toEqual([]);
    // Suggested together, the new start is what the end is held against.
    expect(applySuggestions(started, [{ id: "endDate", value: "2027-01-08", source: "said" }, { id: "startDate", value: "2027-01-05", source: "said" }]).filled).toEqual(["startDate", "endDate"]);
  });
  it("asks again when the start moves past the end", () => {
    const both = setAnswer(started, "endDate", "2027-02-01");
    expect(isSettled(both, question("endDate")!)).toBe(true);
    expect(isSettled(setAnswer(both, "startDate", "2027-03-01"), question("endDate")!)).toBe(false);
  });
});

describe("what the model may do", () => {
  it("never receives names or contact details", () => {
    const shared = shareable({ ...body.answers, phone: "555-0100" });
    expect(shared.hours12).toBe("1890");
    expect(Object.keys(shared)).not.toEqual(expect.arrayContaining(["fullName"]));
    expect(shared.fullName ?? shared.workEmail ?? shared.manager ?? shared.phone).toBeUndefined();
  });
  it("applies only valid answers, and never lets a guess replace something known", () => {
    const start = setAnswer(withRecord(EMPTY, TODAY), "schedule", "reduced");
    const { intake, filled } = applySuggestions(start, [
      { id: "familyRel", value: "parent", source: "said" },
      { id: "reason", value: "family-health", source: "said" },
      { id: "schedule", value: "continuous", source: "assumed" },
      { id: "hours12", value: "10", source: "assumed" },
      { id: "startDate", value: "2027-02-30", source: "said" },
      { id: "careType", value: "made-up", source: "said" },
    ]);
    expect(filled).toEqual(["reason", "familyRel"]);
    expect(intake.answers).toMatchObject({ schedule: "reduced", hours12: "1890" });
  });
});

describe("the assistant function", () => {
  const env = { ANTHROPIC_API_KEY: "test" };
  it("reports itself off without a key", async () => {
    expect(await (await handle(new Request("http://x/api/assist"), {})).json()).toEqual({ enabled: false });
    expect((await handle(post(body), {})).status).toBe(503);
  });
  it("returns checked suggestions", async () => {
    const model = fake({ reply: "Noted.", answers: [{ id: "familyRel", value: "parent", certainty: "said" }, { id: "careType", value: "nope", certainty: "said" }], askNext: "nothing" });
    const out = await (await handle(post(body), env, model)).json();
    expect(out).toEqual({ reply: "Noted.", answers: [{ id: "familyRel", value: "parent", source: "said" }] });
    expect(JSON.stringify(model.doGenerateCalls[0].prompt)).not.toContain("Jordan Lee");
  });
  it("refuses other sites, long messages and junk", async () => {
    expect((await handle(post(body, { origin: "https://evil.example", host: "x" }), env, fake({}))).status).toBe(403);
    expect((await handle(post({ ...body, message: "a".repeat(601) }), env, fake({}))).status).toBe(400);
    expect((await handle(post(body), env, fake({ wrong: true }))).status).toBe(502);
  });
});
