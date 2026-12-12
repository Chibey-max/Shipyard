import { diagnoseError, RULES } from "@shipyard-me/doctor";
import cases from "../../../packages/doctor/test/cases.json";

/**
 * Doctor's score on its own test set (DOC-06), worked out when the page is built: the same rule
 * as the package's eval, an answer is right when it names the expected rule, or says unknown
 * when no rule should claim the error.
 */
export function doctorScore() {
  const list = (cases as { cases: { expect: string; error: string }[] }).cases;
  const correct = list.filter((c) => (diagnoseError(c.error).rule ?? "unknown") === c.expect).length;
  return { correct, total: list.length, rules: RULES.length };
}
