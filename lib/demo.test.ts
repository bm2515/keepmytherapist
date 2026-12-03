import {describe, expect, it} from "vitest";
import {interpret, mergePreferences} from "./interpret";
import {emptyPlan, presets, providers} from "./model";
import {networkGap, rankProviders} from "./match";
import {demoBenefits, estimateCosts} from "./cost";
import {assessCase, buildPacket} from "./case";
import {evidenceLabel, evidenceNeeds, sampleRecords} from "./records";
import {states} from "./law";
import {gapSteps,planPathway} from "./case-summary";

function scenario(preset = 0) {
  const {needs,plan:parsed} = interpret(presets[preset].description);
  const plan = {...emptyPlan,...parsed};
  const ranked = rankProviders(providers,needs,plan);
  return {needs,plan,ranked,match:ranked[0],gap:networkGap(ranked,needs,plan)};
}
describe("description", () => {
  it("adds text suggestions without dropping hand-picked preferences", () => {
    const prior = interpret("Anxiety, Spanish, in person in Astoria").needs;
    const parsed = interpret("Anxiety, CBT, Spanish, evenings in Park Slope").needs;
    expect(mergePreferences(prior,parsed)).toMatchObject({
      specialties:["Anxiety"],languages:["Spanish"],formats:["In person"],modalities:["CBT"],availability:["Evenings"],location:"Park Slope",
    });
  });
  it("extracts care preferences, neighborhood and coverage", () => {
    const {needs,plan} = scenario();
    expect(needs).toMatchObject({specialties:["OCD"],modalities:["ERP"],languages:["Spanish"],formats:["In person"],gender:["Woman"],availability:["Evenings"],ages:["Adults"],location:"Park Slope"});
    expect(plan).toMatchObject({insurer:"aetna",type:"PPO",funding:"fully-insured"});
  });
  it("handles negation, aliases and ZIPs", () => {
    expect(interpret("No telehealth, face-to-face for my teenager near 11372. Optum EPO, self-funded.")).toMatchObject({
      needs:{location:"Jackson Heights",formats:["In person"],ages:["Teens"]},plan:{insurer:"uhc",type:"EPO",funding:"self-funded"},
    });
  });
});
describe("ranking and evidence", () => {
  it("shows the intended gap without treating a virtual opening as in-person", () => {
    const {match,gap} = scenario();
    expect(match.provider.name).toBe("Lucía Marín");
    expect(match.fit).toBe(100);
    expect(match.inNetwork).toBe(false);
    expect(gap.listed.length).toBeGreaterThan(0);
    expect(gap.timely.length).toBeGreaterThan(0);
    expect(gap.usable).toHaveLength(0);
  });
  it("also returns a best in-network match when available", () => {
    const {match} = scenario(1);
    expect(match.provider.name).toBe("Maya Ibarra");
    expect(match.inNetwork).toBe(true);
  });
});
describe("session cost", () => {
  it("subtracts the remaining deductible before coinsurance and retains the fee above the allowance", () => {
    expect(estimateCosts(220,{...demoBenefits("PPO"),outOfNetworkDeductible:40})).toMatchObject({
      allowed:140,reimbursement:60,withoutAgreement:160,reimbursementAfterDeductible:84,afterDeductible:136,sca:35,
    });
  });
  it("does not assume reimbursement for a plan without OON coverage", () => {
    expect(estimateCosts(220,demoBenefits("HMO"))).toMatchObject({reimbursement:0,withoutAgreement:220,sca:25});
  });
});
describe("case and state rules", () => {
  it("explains the network gap in order and presents the right plan pathway", () => {
    const {gap,needs,plan} = scenario();
    expect(gapSteps(gap,needs).map(({count}) => count)).toEqual([
      gap.listed.length,gap.clinical.length,gap.timely.length,0,0,
    ]);
    expect(gapSteps(gap,needs)[3].label).toBe("Can see you in person");
    expect(planPathway(plan).summary).toContain("3 business days");
    expect(planPathway({...plan,funding:"self-funded"}).summary).toContain("ERISA");
    expect(planPathway({...plan,state:"CA"}).title).toBe("Verify the California pathway");
  });
  it("uses the verified NY route only for fully insured NY coverage", () => {
    const {gap,match,needs,plan} = scenario();
    const score = assessCase(gap,match,needs,plan);
    const selfFunded = {...plan,funding:"self-funded" as const};
    expect(score.score).toBeGreaterThan(75);
    expect(score.factors.find((factor) => factor.label === "Location fit")?.points).toBe(3);
    expect(assessCase(gap,match,{...needs,location:"Astoria"},plan).factors.find((factor) => factor.label === "Location fit")?.points).toBe(0);
    expect(assessCase(gap,match,needs,selfFunded).score).toBeLessThan(score.score);
    expect(buildPacket(match,needs,plan)[0].content).toContain("3 business days");
    expect(buildPacket(match,needs,selfFunded)[0].content).not.toContain("11 NYCRR");
    expect(buildPacket(match,needs,{...plan,state:"CA"})[0].content).toContain("Verify current state law");
  });
  it("separates clinical evidence from preferences and only asserts continuity for the current therapist", () => {
    const {needs,plan} = scenario();
    const evidence = evidenceNeeds(needs,sampleRecords);
    expect(evidence.specialties).toEqual(["ADHD"]);
    expect(evidence.languages).toEqual([]);
    expect(evidenceLabel(sampleRecords,"In person")).toBe("Backed by your records");
    expect(evidenceLabel(sampleRecords,"Mandarin")).toBe("Your preference");
    const ranked = rankProviders(providers,needs,plan);
    const current = ranked.find(({provider}) => provider.id===sampleRecords.therapistId)!;
    const packet = buildPacket(current,needs,plan,sampleRecords,true,"SIMULATED OUTREACH");
    expect(packet[0].content).toContain("summary documents ADHD");
    expect(packet.find(({title}) => title==="Continuity of care")?.content).toContain("current treating therapist");
    expect(packet.find(({title}) => title==="Clinical and provider details")?.content).toContain("only in-person option");
    expect(packet.find(({title}) => title==="Network-gap attempt log")?.content).toBe("SIMULATED OUTREACH");
    const different = buildPacket(ranked.find(({provider}) => provider.id!==sampleRecords.therapistId)!,needs,plan,sampleRecords);
    expect(different.find(({title}) => title==="Continuity of care")?.content).toContain("does not assert continuity");
    expect(different.find(({title}) => title==="Clinical and provider details")?.content).not.toContain("only in-person option");
  });
  it("matches the deck's 33 / 15 / 3 classification without claiming other states are verified", () => {
    expect(states).toHaveLength(51);
    expect(states.filter((state) => state.classification === "Out-of-network access rule")).toHaveLength(33);
    expect(states.filter((state) => state.classification === "Network rules only")).toHaveLength(15);
    expect(states.filter((state) => state.classification.startsWith("No state"))).toHaveLength(3);
  });
});
