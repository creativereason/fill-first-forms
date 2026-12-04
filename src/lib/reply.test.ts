import { describe, expect, it } from "vitest";
import { formatPhone } from "./phone";
import { question } from "./questions";
import { isAgreement, readReply, readText } from "./reply";

const TODAY = "2026-12-03";
const read = (id: string, text: string) => readReply(question(id)!, text, TODAY);

describe("typing an answer to the question on screen", () => {
  it("takes numbers", () => {
    expect(read("usedWeeks", "1")).toBe("1");
    expect(read("usedWeeks", "none")).toBe("0");
    expect(read("usedWeeks", "two weeks")).toBe("2");
    expect(read("hours12", "about 1,250 hours")).toBe("1250");
    expect(read("usedWeeks", "2 hours")).toBeUndefined();
  });
  it("takes choices by label or an unambiguous word", () => {
    expect(read("flightCrew", "No.")).toBe("no");
    expect(read("familyRel", "my mom")).toBe("parent");
    expect(read("careType", "surgery")).toBe("inpatient");
    expect(read("providerSeen", "not yet")).toBe("not-yet");
    expect(read("careType", "banana")).toBeUndefined();
  });
  it("takes dates, without guessing the year of a past one", () => {
    expect(read("startDate", "January 12")).toBe("2027-01-12");
    expect(read("startDate", "12/20/2026")).toBe("2026-12-20");
    expect(read("startDate", "February 30")).toBeUndefined();
    expect(read("hireDate", "March 3")).toBeUndefined();
    expect(read("hireDate", "March 3, 2020")).toBe("2020-03-03");
  });
  it("checks email and phone, and takes short text", () => {
    expect(read("personalEmail", "j@example.com")).toBe("j@example.com");
    for (const typed of ["5555550100", "555.555.0100", "+1 555 555 0100", "(555) 555-0100"]) expect(read("phone", typed)).toBe("(555) 555-0100");
    expect(read("phone", "555-0100")).toBeUndefined();
    expect(read("phone", "25555550100")).toBeUndefined();
    expect(["555", "5555", "5555550"].map(formatPhone)).toEqual(["555", "(555) 5", "(555) 555-0"]);
    expect(readText(question("manager")!, "Sam Rivera")).toBe("Sam Rivera");
    expect(readText(question("workState")!, "il")).toBe("IL");
    expect(readText(question("manager")!, "why do you ask?")).toBeUndefined();
    expect(isAgreement("That’s right")).toBe(true);
  });
  it("leaves descriptions alone", () => {
    expect(read("usedWeeks", "My mom is having surgery and I need 4 weeks off")).toBeUndefined();
  });
});
