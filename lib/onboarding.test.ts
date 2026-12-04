import {describe,expect,it} from "vitest";
import {eligibilityOf,lookupMember,sampleCards} from "./coverage";
import {defaultPrice,explore,leo,parseExplorerSearch,profileDetails} from "./explore";
import {estimatePeriodCosts} from "./cost";

describe("insurance-first search", () => {
  it("parses supported descriptions into filter labels without treating a preference as insurance", () => {
    expect(parseExplorerSearch("A Mandarin-speaking woman near Park Slope, in-person CBT for postpartum anxiety and ADHD, evenings or weekends, a parent or immigrant with Aetna")).toEqual({
      location:"Park Slope",
      traits:["Anxiety","ADHD","Postpartum","CBT","Mandarin","In person","Evenings","Weekends","Woman","Parent","Immigrant"],
    });
    expect(parseExplorerSearch("No weekends or telehealth. No immigrant. Spanish near Astoria")).toEqual({location:"Astoria",traits:["Spanish"]});
  });
  it("carries deductible progress across visits, not across a plan-year reset", () => {
    const ppo = eligibilityOf(lookupMember("W284019376")!).benefits;
    expect(estimatePeriodCosts(160,4,ppo)).toEqual({inNetwork:140,outOfNetwork:604,sca:140});
    expect(estimatePeriodCosts(160,48,ppo)).toEqual({inNetwork:1680,outOfNetwork:3948,sca:1680});
    const epo = eligibilityOf(lookupMember("XEMP551209")!).benefits;
    expect(estimatePeriodCosts(160,4,epo)).toEqual({inNetwork:108,outOfNetwork:640,sca:108});
  });
  it("derives sample plan eligibility and retains only the end of the member ID", () => {
    const aetna = lookupMember(" W2840-19376 ")!;
    expect(aetna).toMatchObject({memberId:"•••• 9376",insurer:"aetna",state:"NY",type:"PPO"});
    expect(eligibilityOf(aetna)).toMatchObject({deductible:1000,deductibleMet:500,accessDays:10,benefits:{outOfNetworkCovered:true,inNetworkCopay:35}});
    expect(eligibilityOf(lookupMember("XEMP551209")!)).toMatchObject({deductible:null,benefits:{outOfNetworkCovered:false}});
    expect(eligibilityOf(lookupMember("UHC123456")!)).toMatchObject({accessDays:null});
    expect(lookupMember("123")).toBeNull();
  });
  it("splits matching pins into both network groups without counting filtered-out providers", () => {
    const result = explore("Park Slope",5,"aetna",["In person","Spanish"]);
    expect(result.network).toBe(result.pins.filter(({state}) => state==="network").length);
    expect(result.outOfNetwork).toBe(result.pins.filter(({state}) => state==="out").length);
    expect(result.remaining).toHaveLength(result.network+result.outOfNetwork);
    expect(result.pins.some(({state}) => state==="off")).toBe(true);
  });
  it("keeps all three sample plans available and preserves Leo's network gap", () => {
    expect(sampleCards.map(({memberId}) => lookupMember(memberId)?.type)).toEqual(["PPO","PPO","EPO"]);
    const result = explore("Park Slope",5,"aetna",leo);
    expect(result.steps.map(({network}) => network)).toEqual([16,4,1,1,0]);
    expect(result.remaining).toHaveLength(0);
  });
  it("widens a radius search, switches to map bounds, and narrows by session fee", () => {
    const local = explore("Park Slope",1,"aetna",[]);
    const wide = explore("Park Slope",25,"aetna",[]);
    expect(wide.remaining.length).toBeGreaterThan(local.remaining.length);
    const provider = wide.remaining.at(-1)!;
    const bounds = {south:provider.lat-.001,west:provider.lng-.001,north:provider.lat+.001,east:provider.lng+.001};
    const visible = explore("Park Slope",1,"aetna",[],defaultPrice,bounds);
    expect(visible.remaining).toContain(provider);
    expect(visible.remaining.length).toBeLessThan(wide.remaining.length);
    const affordable = explore("Park Slope",25,"aetna",[],{min:defaultPrice.min,max:defaultPrice.min});
    expect(affordable.remaining.length).toBeGreaterThan(0);
    expect(affordable.remaining.length).toBeLessThan(wide.remaining.length);
    expect(affordable.remaining.every(({fee}) => fee===defaultPrice.min)).toBe(true);
  });
  it("shows stable sample profile details and only dates positive approval counts", () => {
    const details = explore("Park Slope",25,"aetna",[]).remaining.map((provider) => {
      const info = profileDetails(provider);
      expect(profileDetails(provider)).toEqual(info);
      expect(info.lastApproved===null).toBe(info.approvals===0);
      return info;
    });
    expect(details.some(({lastApproved}) => /^[A-Z][a-z]{2} 20\d{2}$/.test(lastApproved ?? ""))).toBe(true);
  });
});
