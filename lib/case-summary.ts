import { stateRule } from "./law";
import type { Gap } from "./match";
import type { Needs, Plan } from "./model";

export function gapSteps(gap: Gap, needs: Needs) {
  return [
    { label: "Listed in network", count: gap.listed.length },
    { label: "Match care and language needs", count: gap.clinical.length },
    { label: gap.wait ? `Open within ${gap.wait} business days` : "Have a listed opening", count: gap.timely.length },
    { label: needs.formats.length === 1 && needs.formats[0] === "In person" ? "Can see you in person" : "Match your visit format", count: gap.usable.length },
    { label: "Also match your preferences", count: gap.preferences.length },
  ];
}

export function planPathway(plan: Plan) {
  const rule = stateRule(plan.state);
  if (rule?.code === "NY" && plan.funding === "fully-insured") return {
    title: "New York’s access complaint process",
    summary: `For covered plans, the standard for an initial outpatient appointment is ${rule.initialWait} business days. After receiving an access complaint, the plan has ${rule.complaintWait} business days to identify an appropriate in-network option.`,
    detail: "If none is available and the proposed provider meets the rule’s conditions, you can request an out-of-network referral at in-network cost-sharing.",
  };
  if (plan.funding === "self-funded") return {
    title: "Ask for a plan exception",
    summary: "State insurance mandates generally do not directly govern self-funded ERISA plans.",
    detail: "The draft asks the plan to explain its exception process, any federal protections that apply and how to appeal.",
  };
  return {
    title: `Verify the ${rule?.name ?? "state"} pathway`,
    summary: "Confirm your plan funding and which access rules apply before relying on a state citation.",
    detail: "The draft requests an exception under your plan without assuming a state-law entitlement.",
  };
}
