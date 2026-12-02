const names = new Intl.DisplayNames(["en"], {type:"region"});
const abbreviations = {
  AL:"Alabama", AK:"Alaska", AZ:"Arizona", AR:"Arkansas", CA:"California", CO:"Colorado", CT:"Connecticut",
  DE:"Delaware", DC:"District of Columbia", FL:"Florida", GA:"Georgia", HI:"Hawaii", ID:"Idaho", IL:"Illinois",
  IN:"Indiana", IA:"Iowa", KS:"Kansas", KY:"Kentucky", LA:"Louisiana", ME:"Maine", MD:"Maryland",
  MA:"Massachusetts", MI:"Michigan", MN:"Minnesota", MS:"Mississippi", MO:"Missouri", MT:"Montana", NE:"Nebraska",
  NV:"Nevada", NH:"New Hampshire", NJ:"New Jersey", NM:"New Mexico", NY:"New York", NC:"North Carolina",
  ND:"North Dakota", OH:"Ohio", OK:"Oklahoma", OR:"Oregon", PA:"Pennsylvania", RI:"Rhode Island",
  SC:"South Carolina", SD:"South Dakota", TN:"Tennessee", TX:"Texas", UT:"Utah", VT:"Vermont", VA:"Virginia",
  WA:"Washington", WV:"West Virginia", WI:"Wisconsin", WY:"Wyoming",
};
const access = new Set("AK ME VT NH WA MT ND IL MI NY NV WY SD PA CT CA UT CO NE MO KY WV VA DE NM AR TN SC MS AL GA HI TX".split(" "));
const noRule = new Set(["AZ","OH","FL"]);
const citations: Record<string,{name:string;url:string}[]> = {
  NY:[
    {name:"11 NYCRR §§ 38.4 and 38.5",url:"https://www.law.cornell.edu/regulations/new-york/11-NYCRR-38.5"},
    {name:"N.Y. Ins. Law § 4804",url:"https://www.nysenate.gov/legislation/laws/ISC/4804"},
    {name:"N.Y. Ins. Law § 3241",url:"https://www.nysenate.gov/legislation/laws/ISC/3241"},
    {name:"N.Y. Ins. Law § 4910 (external appeal)",url:"https://www.nysenate.gov/legislation/laws/ISC/4910"},
  ],
  IL:[{name:"Illinois Public Act 103-0906 (verify applicability)",url:"https://www.ilga.gov/legislation/publicacts/fulltext.asp?Name=103-0906"}],
  HI:[{name:"Haw. Rev. Stat. ch. 431:26 (verify applicability)",url:"https://www.capitol.hawaii.gov/hrscurrent/Vol09_Ch0431-0435H/HRS0431/"}],
};
export const states = Object.entries(abbreviations).map(([code,name]) => ({
  code, name, classification: access.has(code) ? "Out-of-network access rule" : noRule.has(code) ? "No state network law in source deck" : "Network rules only",
  verification: code === "NY" ? "Detailed NY pathway" : "Research classification; verify current law and plan applicability",
  citations: citations[code] ?? [],
  initialWait: code === "NY" ? 10 : null,
  complaintWait: code === "NY" ? 3 : null,
  distance: code === "NY" ? "Reasonable distance when in-person care is specifically requested; the cited rule does not give a fixed mileage or time limit." : null,
}));
export function stateRule(code: string) {
  return states.find((state) => state.code === code);
}
export function regionName(code: string) {
  return stateRule(code)?.name ?? (code.length === 2 ? names.of(code) : undefined) ?? "the plan’s state";
}
export const federal = [
  {name:"No Surprises Act continuity of care",url:"https://www.law.cornell.edu/uscode/text/42/300gg-113",detail:"Up to 90 days at in-network terms for eligible continuing-care patients when a provider’s contract or network relationship ends. Changing plans or wanting to keep a therapist does not by itself qualify."},
  {name:"Mental Health Parity and Addiction Equity Act",url:"https://www.dol.gov/agencies/ebsa/laws-and-regulations/laws/mental-health-and-substance-use-disorder-parity",detail:"Where applicable, comparable mental health and medical/surgical benefit restrictions may be subject to federal parity rules. This is not an automatic referral or SCA right."},
  {name:"ERISA preemption",url:"https://www.law.cornell.edu/uscode/text/29/1144",detail:"State insurance mandates generally do not directly govern self-funded ERISA plans. Confirm the plan documents and applicable federal protections."},
];
