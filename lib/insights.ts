const carriers = ["Aetna","Cigna","Empire BCBS","UnitedHealthcare"];
const needs = ["Continuity of care","Language access","Specialty care","In-person access"];
export const sampleOutcomes = Array.from({length:64},(_,i) => {
  const insurer = carriers[i%carriers.length];
  const need = needs[(i+Math.floor(i/4))%needs.length];
  const decision = (i*11+Math.floor(i/4)*3)%19;
  const status = decision<8 ? "Approved" : decision<16 ? "Denied" : "Pending";
  const date = new Date(Date.UTC(2026,10,30-i*2)).toISOString().slice(0,10);
  return {id:`SCA-${2104-i}`,insurer,need,status,date,days:status==="Pending" ? null : 6+(i*7)%32};
});

export function summarizeOutcomes(rows=sampleOutcomes) {
  const decided = rows.filter(({days}) => days!==null);
  const approved = decided.filter(({status}) => status==="Approved").length;
  const times = decided.flatMap(({days}) => days===null ? [] : [days]).sort((a,b) => a-b);
  const middle = Math.floor(times.length/2);
  const median = times.length ? times.length%2===0 ? (times[middle-1]+times[middle])/2 : times[middle] : null;
  return {decided:decided.length,approved,rate:decided.length ? Math.round(approved/decided.length*100) : null,median};
}

export function outcomeGroups(key:"insurer"|"need",rows=sampleOutcomes) {
  return [...new Set(rows.map((row) => row[key]))].sort().map((label) => ({
    label,...summarizeOutcomes(rows.filter((row) => row[key]===label)),
  }));
}
