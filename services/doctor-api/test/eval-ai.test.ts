import { describe, expect, it } from "vitest";
import { grade, loadAiCases, type AiCase } from "../scripts/eval-ai.ts";

const pausable: AiCase = { id: "pausable", expect: "answer", error: "execution reverted: Pausable: paused", keywords: [["paus"], ["unpause"]], cite: "Pausable|casebook" };
const react: AiCase = { id: "react", expect: "decline", error: "Hydration failed" };

describe("AI eval grading", () => {
  it("passes an answer with every keyword group and a matching source", () => {
    const a = { known: true, cause: "The contract is paused.", fix: ["Call unpause() from the owner"], sources: ["https://github.com/Chibey-max/Shipyard/blob/main/docs/doctor-casebook.md#L1-L9"] };
    expect(grade(pausable, a)).toMatchObject({ pass: true, got: "answered" });
  });

  it("fails answers that miss a keyword group or the expected source, and declines", () => {
    expect(grade(pausable, { known: true, cause: "The contract is paused.", fix: ["Wait"], sources: ["https://x/Pausable.sol"] })).toMatchObject({ pass: false, missing: ["unpause"] });
    expect(grade(pausable, { known: true, cause: "paused", fix: ["unpause it"], sources: ["https://x/tx.go"] }).pass).toBe(false);
    expect(grade(pausable, { known: false, cause: "unknown", fix: [], sources: [] })).toMatchObject({ pass: false, got: "declined" });
    expect(grade(pausable, { state: "busy" })).toMatchObject({ pass: false, got: "busy" });
  });

  it("trusts a rule answer's own sources", () => {
    expect(grade(pausable, { known: true, rule: "X", cause: "paused", fix: ["unpause"], sources: ["https://docs.mec.me/x"] }).pass).toBe(true);
  });

  it("passes a decline case only when Doctor says it is not sure", () => {
    expect(grade(react, { known: false, cause: "unknown", fix: [], sources: [] }).pass).toBe(true);
    expect(grade(react, { known: true, cause: "React", fix: ["x"], sources: ["s"] }).pass).toBe(false);
  });

  it("ships a case file with unique ids, both kinds and valid patterns", () => {
    const cases = loadAiCases();
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(cases.filter((c) => c.expect === "answer").length).toBeGreaterThanOrEqual(30);
    expect(cases.filter((c) => c.expect === "decline").length).toBeGreaterThanOrEqual(5);
    for (const c of cases) if (c.cite) expect(() => new RegExp(c.cite!)).not.toThrow();
  });
});
