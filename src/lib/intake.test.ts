import { describe, expect, it } from "vitest";
import { addBusinessDays } from "./dates";
import { extract, foundAnswers } from "./extract";
import { EMPTY, applyDescription, nextQuestion, progress, setAnswer, withRecord, recordSuggestion } from "./intake";
import { QUESTIONS, applicable } from "./questions";
import { certificationForm, coverageProblem, flags, status, weeksRequested } from "./rules";

const TODAY = "2026-12-03"; // a Thursday

describe("question list", () => {
  it("has unique ids", () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
  it("asks 32 questions for a block of leave for your own health", () => {
    expect(applicable({ reason: "own-health", schedule: "continuous" })).toHaveLength(32);
    expect(progress(EMPTY)).toMatchObject({ answered: 0, estimate: true });
  });
  it("shows the record as already answered", () => {
    expect(progress(withRecord(EMPTY, TODAY)).answered).toBe(10);
  });
});

describe("reading a description", () => {
  it("finds a parent's planned surgery", () => {
    const f = extract("My mom is having surgery on January 12 and I need 4 weeks off. It's scheduled.", TODAY);
    expect(foundAnswers(f)).toMatchObject({ reason: "family-health", familyRel: "parent", careType: "inpatient", startDate: "2027-01-12", schedule: "continuous", endDate: "2027-02-08", foreseeable: "planned" });
    expect(f.reason.source).toBe("said");
    expect(f.endDate.source).toBe("assumed");
  });
  it("reads intermittent leave for an ongoing condition", () => {
    expect(foundAnswers(extract("My migraines flare up and I need a few days a month", TODAY))).toMatchObject({ reason: "own-health", careType: "chronic", schedule: "intermittent", frequency: "monthly" });
  });
  it("does not treat lead time as leave length", () => {
    const f = extract("We're expecting a baby in 3 months", TODAY);
    expect(f.reason.value).toBe("birth");
    expect(f.endDate).toBeUndefined();
  });
  it("keeps in-laws distinct from parents", () => {
    expect(extract("my mother-in-law needs care after a stroke", TODAY).familyRel.value).toBe("in-law");
  });
  it("tells deployment from military caregiving", () => {
    expect(extract("My husband is being deployed next month", TODAY).reason.value).toBe("exigency");
    expect(extract("I need to care for my son, a veteran recovering from an injury", TODAY).reason.value).toBe("military-care");
  });
  it("fills nothing from unrelated text", () => {
    expect(extract("hello there", TODAY)).toEqual({});
  });
  it("never overwrites an answer the person gave", () => {
    const mine = setAnswer(EMPTY, "reason", "own-health");
    expect(applyDescription(mine, "my mom is having surgery", TODAY).intake.answers.reason).toBe("own-health");
  });
  it("asks to confirm a guessed reason first", () => {
    const { intake } = applyDescription(EMPTY, "I'm having surgery next month", TODAY);
    expect(nextQuestion(intake)?.id).toBe("reason");
  });
});

describe("skipping", () => {
  it("reaches the end when everything left is skipped", () => {
    const skipped = applicable({}).map((q) => q.id);
    expect(nextQuestion({ ...EMPTY, skipped })).toBeUndefined();
  });
});

describe("rules", () => {
  const base = { reason: "own-health", startDate: "2027-01-04", hireDate: "2023-01-09", hours12: "1890", worksite50: "yes", flightCrew: "no" };
  it("applies the three eligibility tests", () => {
    expect(status(base)).toBe("likely");
    expect(status({ ...base, hours12: "900" })).toBe("unlikely");
    expect(status({ ...base, worksite50: "unsure" })).toBe("review");
    expect(status({ ...base, hireDate: "2026-06-01" })).toBe("unlikely");
    expect(status({ ...base, hireDate: "2026-06-01", priorService: "yes" })).toBe("review");
    expect(status({})).toBe("incomplete");
  });
  it("picks the certification form from the reason", () => {
    expect(certificationForm(base)?.number).toBe("WH-380-E");
    expect(certificationForm({ reason: "birth" })).toBeUndefined();
    expect(certificationForm({ reason: "military-care", memberStatus: "veteran" })?.number).toBe("WH-385-V");
  });
  it("catches uncovered relationships", () => {
    expect(coverageProblem({ reason: "family-health", familyRel: "sibling" })).toBeDefined();
    expect(coverageProblem({ reason: "family-health", familyRel: "raised-me" })).toBeUndefined();
  });
  it("flags more leave than remains, and bonding leave in pieces", () => {
    const long = { ...base, schedule: "continuous", endDate: "2027-04-30", usedWeeks: "2" };
    expect(weeksRequested(long)).toBeGreaterThan(10);
    expect(flags(long, TODAY).some((f) => f.text.includes("requested"))).toBe(true);
    expect(flags({ reason: "birth", schedule: "intermittent" }, TODAY)[0].cite).toBe("825.202");
  });
  it("counts business days across a weekend", () => {
    expect(addBusinessDays(TODAY, 5)).toBe("2026-12-10");
  });
});

describe("start date for bonding leave", () => {
  const born = setAnswer(setAnswer(EMPTY, "reason", "birth"), "eventDate", "2027-04-01");
  it("is offered from the birth or placement date, as a guess to check", () => {
    expect([born.answers.startDate, born.sources.startDate]).toEqual(["2027-04-01", "assumed"]);
    expect(setAnswer(born, "eventDate", "2027-05-02").answers.startDate).toBe("2027-05-02");
  });
  it("never replaces what the person chose", () => {
    const chosen = setAnswer(born, "startDate", "2027-03-25");
    expect(setAnswer(chosen, "eventDate", "2027-05-02").answers.startDate).toBe("2027-03-25");
    // Confirming the guess makes it theirs too.
    expect(setAnswer(setAnswer(born, "startDate", "2027-04-01"), "eventDate", "2027-05-02").answers.startDate).toBe("2027-04-01");
  });
  it("goes away if the guess no longer applies", () => {
    expect(setAnswer(born, "reason", "own-health").answers.startDate).toBeUndefined();
    expect(setAnswer(born, "eventDate", "").answers.startDate).toBeUndefined();
    expect(setAnswer(setAnswer(EMPTY, "reason", "own-health"), "eventDate", "2027-04-01").answers.startDate).toBeUndefined();
  });
});

describe("other answers that follow", () => {
  const answers = (...pairs: [string, string][]) => pairs.reduce((i, [id, v]) => setAnswer(i, id, v), EMPTY);
  it("guesses from the reason, the duty date and the contact preference", () => {
    expect(answers(["reason", "placement"]).answers.foreseeable).toBe("planned");
    expect(answers(["reason", "exigency"], ["dutyDate", "2027-03-01"]).answers.startDate).toBe("2027-03-01");
    const email = answers(["contactPref", "email"]);
    expect([email.answers.noticeDelivery, email.sources.noticeDelivery]).toEqual(["email", "assumed"]);
    expect(setAnswer(email, "contactPref", "phone").answers.noticeDelivery).toBeUndefined();
    expect(answers(["noticeDelivery", "mail"], ["contactPref", "email"]).answers.noticeDelivery).toBe("mail");
  });
  it("doesn’t ask about earlier service once there are 12 months", () => {
    const asked = (hired: string, start: string) => applicable({ hireDate: hired, startDate: start }).some((q) => q.id === "priorService");
    expect(asked("2024-01-01", "2027-01-12")).toBe(false);
    expect(asked("2026-06-01", "2027-01-12")).toBe(true);
    // Short of 12 months today, but not by the time the leave starts.
    expect(asked("2026-01-01", "2027-01-12")).toBe(false);
  });
  it("only suggests from the record, without filling in", () => {
    const signedIn = withRecord(EMPTY, TODAY);
    expect(signedIn.answers.usedWeeks).toBeUndefined();
    expect([recordSuggestion(signedIn, "usedWeeks"), recordSuggestion(signedIn, "flightCrew")]).toEqual(["0", "no"]);
    expect(recordSuggestion(setAnswer(signedIn, "usedWeeks", "2"), "usedWeeks")).toBeUndefined();
    expect(recordSuggestion(EMPTY, "usedWeeks")).toBeUndefined();
  });
});
