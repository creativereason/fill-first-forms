import { describe, expect, it } from "vitest";
import { acknowledge } from "./acknowledge";
import { extract } from "./extract";

const say = (words: string) => acknowledge(words, extract(words, "2026-12-03").reason?.value);

describe("acknowledging what someone shares", () => {
  it("congratulates a new child", () => {
    expect(say("We’re expecting a baby in 3 months and I want time to bond")).toBe("Congratulations!");
    expect(say("We are adopting in April")).toBe("Congratulations!");
  });
  it("is sorry about illness", () => {
    expect(say("My mom is having surgery on January 12")).toBe("I’m sorry to hear that.");
    expect(say("My migraines flare up")).toBe("I’m sorry you’re dealing with that.");
  });
  it("never congratulates a loss or a worry", () => {
    expect(say("We lost the baby last week")).toBe("I’m so sorry.");
    expect(say("I had a miscarriage")).toBe("I’m so sorry.");
    expect(say("Our newborn is in the NICU")).toBeUndefined();
    expect(say("The adoption fell through")).toBeUndefined();
    expect(say("I’m expecting to need surgery")).not.toBe("Congratulations!");
  });
  it("stays quiet when there is no news", () => {
    expect(say("I start in March")).toBeUndefined();
  });
});
