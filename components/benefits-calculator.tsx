"use client";

import { useState } from "react";
import { Calculator, ChevronDown } from "lucide-react";
import { eligibilityOf, type Coverage } from "../lib/coverage";
import { estimatePeriodCosts } from "../lib/cost";

const dollars = (value:number) => value.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});

export function BenefitsCalculator({coverage,initialRate=160}:{coverage:Coverage;initialRate?:number}) {
  const [sessions,setSessions] = useState(4);
  const [rate,setRate] = useState(initialRate);
  const {benefits,deductible,deductibleMet} = eligibilityOf(coverage);
  const month = estimatePeriodCosts(rate,sessions,benefits);
  const year = estimatePeriodCosts(rate,sessions*12,benefits);
  const rows = [
    {key:"inNetwork",label:"In-network therapist"},
    {key:"outOfNetwork",label:"Out of network without an agreement"},
    {key:"sca",label:"With an approved single case agreement"},
  ] as const;
  return <details className="disclosure benefits-calculator">
    <summary><span><Calculator size={17}/> Estimate your therapy costs</span><ChevronDown className="disclosure-icon" size={16}/></summary>
    <div className="disclosure-body">
      <div className="calculator-inputs">
        <label>Sessions per month <output>{sessions}</output><input aria-label="Sessions per month" type="range" min={1} max={12} value={sessions} onChange={(event) => setSessions(Number(event.target.value))}/></label>
        <label>Therapist rate per session <output>{dollars(rate)}</output><input aria-label="Therapist rate per session" aria-valuetext={dollars(rate)} type="range" min={50} max={400} value={rate} onChange={(event) => setRate(Number(event.target.value))}/></label>
      </div>
      <p className="fine-print">{deductible!==null && deductibleMet!==null
        ? `Out-of-network deductible: ${dollars(deductibleMet)} of ${dollars(deductible)} met. You pay ${benefits.outOfNetworkCoinsurance*100}% of the allowed amount after the deductible, plus any charge above that amount.`
        : "This sample plan does not reimburse out-of-network visits without an agreement."}</p>
      <table className="calculator-costs"><thead><tr><th scope="col">Estimated patient cost</th><th scope="col">First month</th><th scope="col">12 months</th></tr></thead>
        <tbody>{rows.map(({key,label}) => <tr key={key}><th scope="row">{label}</th><td>{dollars(month[key])}</td><td>{dollars(year[key])}</td></tr>)}</tbody></table>
      <p className="fine-print">Sample estimates start at your current deductible progress and assume no plan-year reset or other claims. An agreement is not guaranteed.</p>
    </div>
  </details>;
}
