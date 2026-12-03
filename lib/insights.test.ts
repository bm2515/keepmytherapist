import { describe, expect, it } from "vitest";
import { outcomeGroups, sampleOutcomes, summarizeOutcomes } from "./insights";

describe("sample SCA insights", () => {
  it("excludes pending cases from approval rates and decision times", () => {
    const [first,second,third] = sampleOutcomes;
    const rows = [{...first,status:"Approved",days:5},{...second,status:"Denied",days:10},{...third,status:"Pending",days:null}];
    expect(summarizeOutcomes(rows)).toEqual({approved:1,decided:2,rate:50,median:7.5});
    expect(outcomeGroups("insurer",rows).reduce((sum,item) => sum+item.decided,0)).toBe(2);
    expect(summarizeOutcomes([rows[2]])).toMatchObject({rate:null,median:null});
  });
});
