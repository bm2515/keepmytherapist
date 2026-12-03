"use client";

import { useRef, useState } from "react";
import { ArrowRight, Camera, CheckCircle2, CreditCard, Heart, Pencil } from "lucide-react";
import { aetnaSample, eligibilityOf, lookupMember, sampleCards, samplePatient, saveCoverage, type Coverage } from "../lib/coverage";
import { insurers } from "../lib/model";

export function InsuranceCard({ coverage }: { coverage: Coverage }) {
  return <div className={`insurance-card card-${coverage.insurer}`}>
    <div className="card-top"><strong>{insurers[coverage.insurer]}</strong><span>{coverage.planName ?? coverage.type}</span></div>
    <div className="card-id"><small>Member ID</small>•••• {coverage.memberId.slice(-4)}</div>
    <div className="card-bottom"><span><small>Group</small>{coverage.group}</span><span><small>Plan</small>{coverage.funding === "self-funded" ? "Self-funded" : "Fully insured"} · {coverage.state}</span></div>
  </div>;
}

export function InsuranceAdded() {
  return <span className="coverage-chip"><CheckCircle2 size={15}/> Insurance added</span>;
}

const dollars = (amount:number) => amount.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
export function BenefitsEligibility({coverage,onContinue,onChange}: {coverage:Coverage;onContinue:()=>void;onChange:()=>void}) {
  const {benefits,deductible,deductibleMet,outOfPocketMax,priorAuthorization,telehealth,accessDays} = eligibilityOf(coverage);
  const rows = [
    ["Out-of-network benefits",benefits.outOfNetworkCovered ? "Yes" : "No, unless an exception is approved"],
    ["Out-of-network deductible",deductible===null ? "Not applicable" : `${dollars(deductibleMet ?? 0)} met of ${dollars(deductible)}`],
    ["In-network out-of-pocket max",dollars(outOfPocketMax)],
    ["Out-of-network coinsurance",benefits.outOfNetworkCovered ? `${benefits.outOfNetworkCoinsurance*100}% after deductible` : "Not applicable"],
    ["In-network therapy visit",benefits.inNetworkCopay===null ? `${benefits.inNetworkCoinsurance*100}% coinsurance` : `${dollars(benefits.inNetworkCopay)} copay`],
    ...(coverage.pcpCopay===undefined ? [] : [["Primary care office visit",`${dollars(coverage.pcpCopay)} copay`]]),
    ["Prior authorization for outpatient therapy",priorAuthorization ? "Required" : "Not required"],
    ["Telehealth",telehealth ? "Covered for eligible visits" : "Not covered"],
    ["Initial outpatient appointment standard",accessDays ? `${accessDays} business days for eligible New York plans` : "Verify with your plan"],
  ];
  return <section className="onboarding benefits-eligibility">
    <div className="page-heading"><InsuranceAdded/><h1 tabIndex={-1}>Your therapy benefits</h1><p>Review the sample coverage we found before looking for care.</p></div>
    <div className="eligibility-grid"><div><InsuranceCard coverage={coverage}/>
      <button type="button" className="subtle" onClick={onChange}><Pencil size={14}/> Change insurance</button></div>
      <dl className="eligibility-rows">{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
    <p className="fine-print">Sample eligibility only. Confirm your actual benefits with your health plan.</p>
    <div className="screen-actions"><button type="button" className="button primary" onClick={onContinue}>Find a therapist <ArrowRight size={16}/></button></div>
  </section>;
}

export function CoverageCapture({ onDone }: { onDone?: () => void }) {
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  function find(id: string) {
    const found = lookupMember(id);
    if (!found) { setError(true); return; }
    saveCoverage(found);
    onDone?.();
  }
  return <div className="coverage-capture">
    <div className="capture-head"><CreditCard size={18}/><div><strong>Add your insurance once</strong><span>Your sample coverage is saved in this browser.</span></div></div>
    <div className="demo-aetna" aria-label="Fictional Aetna insurance card">
      <div className="demo-aetna-top"><strong className="demo-aetna-mark"><Heart size={23} fill="currentColor" aria-hidden="true"/> aetna</strong><span><small>Name</small>{samplePatient.name}</span></div>
      <div className="demo-aetna-id"><small>Member ID</small>{aetnaSample.memberId}</div>
      <div className="demo-aetna-details"><span><small>Plan name</small>{aetnaSample.planName}</span><span><small>Group number</small>{aetnaSample.group}</span><span><small>PCP office visit copay</small>${aetnaSample.pcpCopay.toFixed(2)}</span></div>
      <span className="demo-aetna-label">Sample card · Not valid for care</span>
    </div>
    <button type="button" className="scan-card" onClick={() => file.current?.click()}>
      <Camera size={20}/><span>Upload a sample card</span>
    </button>
    <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(event) => { if (event.target.files?.length) find(sampleCards[0].memberId); event.target.value = ""; }}/>
    <form className="member-form" onSubmit={(event) => { event.preventDefault(); find(memberId); }}>
      <input value={memberId} maxLength={30} onChange={(event) => { setMemberId(event.target.value); setError(false); }} placeholder="Or type a sample member or policy ID" aria-label="Member or policy ID"/>
      <button type="submit" className="button primary">Look up</button>
    </form>
    {error && <p className="error" role="alert">That ID looks too short. Try one of the sample cards below.</p>}
    <div className="sample-cards"><span>Try a sample:</span>{sampleCards.map((card) => <button key={card.memberId} type="button" onClick={() => find(card.memberId)}>{card.note}</button>)}</div>
    <small className="capture-note">Demo only. Use sample information. Uploading a sample image loads the Aetna example; no image is read or saved and nothing is sent to an insurer.</small>
  </div>;
}
