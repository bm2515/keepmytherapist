import {describe,expect,it} from "vitest";
import {eligibilityOf,lookupMember} from "./coverage";
import {explore} from "./explore";

describe("insurance-first search", () => {
  it("derives sample plan eligibility and retains only the end of the member ID", () => {
    const aetna = lookupMember(" W2840-19376 ")!;
    expect(aetna).toMatchObject({memberId:"•••• 9376",insurer:"aetna",state:"NY",type:"PPO"});
    expect(eligibilityOf(aetna)).toMatchObject({deductible:1000,deductibleMet:500,accessDays:10,benefits:{outOfNetworkCovered:true,inNetworkCopay:35}});
    expect(eligibilityOf(lookupMember("XEMP551209")!)).toMatchObject({deductible:null,benefits:{outOfNetworkCovered:false}});
    expect(eligibilityOf(lookupMember("UHC123456")!)).toMatchObject({accessDays:null});
    expect(lookupMember("123")).toBeNull();
  });
  it("loads the personalized sample Aetna plan with or without spaces", () => {
    const spaced = lookupMember("W2840 19376");
    expect(spaced).toEqual(lookupMember("W284019376"));
    expect(spaced).toMatchObject({insurer:"aetna",type:"PPO",planName:"Open Choice PPO",pcpCopay:25,state:"NY",funding:"fully-insured",group:"DEMO41025"});
  });
  it("splits matching pins into both network groups without counting filtered-out providers", () => {
    const result = explore("Park Slope",5,"aetna",["In person","Spanish"]);
    expect(result.network).toBe(result.pins.filter(({state}) => state==="network").length);
    expect(result.outOfNetwork).toBe(result.pins.filter(({state}) => state==="out").length);
    expect(result.remaining).toHaveLength(result.network+result.outOfNetwork);
    expect(result.pins.some(({state}) => state==="off")).toBe(true);
  });
});
