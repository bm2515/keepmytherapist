import { federal, regionName, stateRule } from "./law";
import { type Gap, type Match } from "./match";
import { insurers, type Needs, type Plan } from "./model";

export function assessCase(gap: Gap, match: Match, needs: Needs, plan: Plan) {
  const rule = stateRule(plan.state);
  const ny = rule?.code === "NY" && plan.funding === "fully-insured";
  const minWait = ny ? rule.initialWait : null;
  const provider = match.provider;
  const needsInPerson = needs.formats.length === 1 && needs.formats[0] === "In person";
  const canMeetInPerson = needsInPerson && provider.formats.includes("In person");
  const inRequestedArea = needs.location !== "" && [provider.neighborhood,provider.borough,provider.zip].includes(needs.location);
  const factors: {label:string; points:number; detail:string}[] = [
    {label:"Sample network gap", points:gap.listed.length === 0 ? 0 : gap.usable.length === 0 ? 35 : gap.usable.length === 1 ? 14 : 3,
      detail:gap.listed.length ? `${gap.usable.length} of ${gap.listed.length} sample in-network providers match the care needs, timing and visit format.` : "No sampled listings is not evidence of a real network gap."},
    {label:"Clinical fit", points:needs.specialties.length || needs.modalities.length ? needs.specialties.every((item) => provider.specialties.includes(item)) && needs.modalities.every((item) => provider.modalities.includes(item)) ? 20 : 0 : 0,
      detail:"A therapist should explain why the treatment approach is needed."},
    {label:"In-person access", points:canMeetInPerson ? 6 : 0,
      detail:ny ? "New York’s rule looks at reasonable distance if in-person care is specifically requested." : "Document whether remote care is suitable and how far you can travel."},
    {label:"Location fit", points:canMeetInPerson && inRequestedArea ? 3 : 0,
      detail:`${match.distance !== null ? `The sample therapist is ${match.distance.toFixed(1)} mi away in a straight line. ` : ""}Confirm actual travel time to participating options and to the proposed provider. No fixed NY cutoff is assumed.`},
    {label:"Timely opening", points:provider.openingDays !== null && (!minWait || provider.openingDays <= minWait) ? 9 : 0,
      detail:minWait ? `New York’s initial outpatient standard is ${minWait} business days for covered plans.` : "Ask for the earliest opening and check when the plan can offer care."},
    {label:"Language access", points:needs.languages.some((language) => language !== "English") && needs.languages.every((language) => provider.languages.includes(language)) ? 7 : 0,
      detail:"Tell the plan which language you need for treatment and why."},
    {label:"Continuity of care", points:needs.continuity ? 10 : 0,
      detail:"Only use this for the therapist you already see. Federal 90-day protections have specific eligibility rules."},
    {label:"Plan and state pathway", points:ny ? 10 : 0,
      detail:ny ? "New York has a behavioral health access complaint and conditional out-of-network referral process for covered plans." : plan.funding === "self-funded" ? "State insurance mandates generally do not directly govern self-funded ERISA plans." : "Confirm funding and the plan’s current access rules."},
    {label:"Insurer history", points:0, detail:"No verified approval history is available. This factor does not affect the score."},
  ];
  const score = factors.reduce((sum, factor) => sum + factor.points,0);
  return {
    score, band:score >= 75 ? "Strong starting evidence" : score >= 45 ? "Some support, more to verify" : "More evidence needed",
    factors: [...factors].sort((a,b) => b.points-a.points),
    next:[
      "Ask your plan to identify an in-network provider who can meet your needs. Write down names, dates and outcomes.",
      "Have the therapist confirm availability, credentials and rate, and explain the clinical need.",
      ...(ny ? ["If you need in-person care, specifically request it and document actual travel time to the plan’s alternatives."] : ["Confirm your plan funding and which network exception rules apply."]),
    ],
  };
}

export function buildPacket(match: Match, needs: Needs, plan: Plan) {
  const provider = match.provider;
  const rule = stateRule(plan.state);
  const ny = rule?.code === "NY" && plan.funding === "fully-insured";
  const location = needs.location || "NYC";
  const requirements = [...needs.specialties,...needs.modalities,...needs.languages,...needs.formats,...needs.availability,...needs.ages].join(", ");
  const basis = ny
    ? `Under 11 NYCRR §§ 38.4 and 38.5, please treat this as a behavioral health access complaint. The standard for an initial outpatient appointment is ${rule.initialWait} business days. Please identify an appropriate participating provider within ${rule.complaintWait} business days of receipt. ${rule.distance} If no appropriate participating provider is available and the proposed non-participating provider meets the rule’s conditions, please approve a referral at in-network cost-sharing. N.Y. Insurance Law §§ 4804 and 3241 may also apply based on coverage. If you deny the request, please give the reason in writing and explain internal and any applicable external appeal rights (N.Y. Insurance Law § 4910).`
    : plan.funding === "self-funded"
    ? "Please consider an individual network exception under my plan. I understand that state insurance mandates generally do not directly govern self-funded ERISA plans (29 U.S.C. § 1144). Please identify the plan provisions, any applicable federal protections, and my appeal rights."
    : `Please confirm my plan’s funding and applicable network access rules in ${regionName(plan.state)}. I request an individual network exception under the plan. ${rule?.code !== "NY" ? "Verify current state law and plan applicability before adding a state citation." : "Confirm whether the New York behavioral health referral process applies before relying on it."}`;
  return [
    {title:"Request letter", content:`DEMO DRAFT: not for submission. Replace fictional provider and plan details with verified information.\n\nTo: ${plan.insurer ? insurers[plan.insurer] : "[plan]"} Behavioral Health Member Services\nMember ID: [add privately]\nPlan: ${plan.type || "[confirm plan type]"}\n\nI am requesting help accessing covered outpatient mental health care in or near ${location}${requirements ? `. My needs include ${requirements}` : ""}. [Describe the confirmed access problem and list actual attempts below.]\n\nI am requesting consideration of [verified provider; sample: ${provider.name}, ${provider.credential}] if the network cannot arrange appropriate care. Please confirm the provider’s eligibility, availability, negotiated rate, coverage dates, number of visits, and my cost-sharing in writing before treatment.\n\n${basis}\n\nPlease provide a reference number and written next steps.\n[Name and preferred callback]`},
    {title:"Network-gap attempt log",content:"[Date] | [Provider or insurer contact] | [Phone or reference #] | [Outcome]\n[Date] | [Name] | [Contact] | [First available appointment, format, and travel time]\n\nFill in real calls and responses. Sample directory results are not contact attempts or evidence."},
    {title:"Clinical and provider details",content:`Clinical necessity: [Therapist to explain the treatment need, required modality and why participating options do not meet those needs.]\n\n${needs.continuity ? "Continuity: [If this is your existing therapist, document treatment dates, any contract termination, and clinical risk of interruption.]\n\n" : ""}Proposed rate: $${provider.fee} per visit in this demo. Provider and insurer must agree on the actual rate.\n\nTherapist checklist:\n[ ] Confirm license, NPI and practice address.\n[ ] Confirm earliest appointment, format and treatment plan.\n[ ] Confirm willingness to negotiate and bill under the agreement.\n[ ] Confirm authorization, dates, visit count and balance billing terms in writing.`},
    {title:"Federal protections to check",content:federal.map((rule) => `${rule.name}: ${rule.detail} ${rule.url}`).join("\n\n")},
  ];
}
