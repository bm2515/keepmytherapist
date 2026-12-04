import dynamic from "next/dynamic";
import { useState } from "react";
import { ArrowRight, ChevronDown, List, MapPin } from "lucide-react";
import { demoBenefits, estimateCosts } from "../lib/cost";
import type { Match } from "../lib/match";
import { insurers, type Needs, type Plan } from "../lib/model";

const ProviderMap = dynamic(() => import("./provider-map"), {
  ssr:false,
  loading:() => <div className="map-canvas map-loading">Loading NYC map…</div>,
});

export const money = (value: number) => value.toLocaleString("en-US", {
  style:"currency", currency:"USD", maximumFractionDigits:Number.isInteger(value) ? 0 : 2,
});

type NetworkFilter = "all" | "network" | "oon";

function MatchRow({match,active,onSelect}: {match:Match;active:boolean;onSelect:(id:string)=>void}) {
  const {provider} = match;
  return <button className="match-row" type="button" aria-pressed={active} onClick={() => onSelect(provider.id)}>
    <span className="initials" aria-hidden="true">{provider.name.split(" ").slice(0,2).map((name) => name[0]).join("")}</span>
    <span className="match-name"><strong>{provider.name} <small>{provider.credential}</small></strong>
      <span>{provider.neighborhood} · {match.inNetwork ? "In network" : "Out of network"}</span></span>
    {match.fit!==null && <span className="fit-label">{match.fit}% fit</span>}
  </button>;
}

export function CostDetails({match,plan}: {match:Match;plan:Plan}) {
  if (!plan.type) return null;
  const benefits = demoBenefits(plan.type);
  const costs = estimateCosts(match.provider.fee,benefits);
  return <details className="disclosure">
    <summary>See fit and cost details <ChevronDown className="disclosure-icon" size={16}/></summary>
    <div className="disclosure-body detail-copy">
      <p>{match.provider.formats.join(" or ")} · {match.provider.openingDays===null ? "No sample opening" : `Sample opening in ${match.provider.openingDays} business days`}{match.distance!==null ? ` · ${match.distance.toFixed(1)} mi straight line` : ""}</p>
      {match.reasons.length>0 && <p><strong>Matches:</strong> {match.reasons.join(", ")}</p>}
      {match.missing.length>0 && <p><strong>Not a full match for:</strong> {match.missing.join(", ")}</p>}
      {match.inNetwork ? <p>{benefits.inNetworkCopay===null ? `${benefits.inNetworkCoinsurance*100}% sample coinsurance.` : "Includes the sample plan copay."}</p> : <>
        <p><strong>Provider fee:</strong> {money(costs.fee)}. <strong>Estimated reimbursement now:</strong> {money(costs.reimbursement)}.</p>
        {benefits.outOfNetworkCovered
          ? <p>The sample plan has {money(benefits.outOfNetworkDeductible)} of deductible left, allows {money(costs.allowed)} for the visit, and charges {benefits.outOfNetworkCoinsurance*100}% coinsurance. After the deductible, your share would be {money(costs.afterDeductible)}, including any amount billed over the allowed rate.</p>
          : <p>This sample plan assumes no out-of-network benefits.</p>}
      </>}
      <p className="fine-print">These are examples, not quotes. Confirm your benefits and the provider’s rate before booking.</p>
    </div>
  </details>;
}

export function MatchResults({matches,active,needs,plan,filter,onFilter,onSelect,onCase,calculator}: {
  calculator?:React.ReactNode;
  matches:Match[];
  active:Match|undefined;
  needs:Needs;
  plan:Plan;
  filter:NetworkFilter;
  onFilter:(filter:NetworkFilter)=>void;
  onSelect:(id:string)=>void;
  onCase:()=>void;
}) {
  const [view,setView] = useState<"list"|"map">("list");
  const [more,setMore] = useState(false);
  const costs = active && plan.type ? estimateCosts(active.provider.fee,demoBenefits(plan.type)) : null;
  const shown = more ? matches : active && !matches.slice(0,4).includes(active) ? [...matches.slice(0,3),active] : matches.slice(0,4);
  const estimate = active && costs && <div className="match-focus">
    <div className="match-summary">
      <div><h2>{active.provider.name}</h2><small>Sample cost per session</small>
        <dl className="cost-receipt">{active.inNetwork ? <div><dt>In network</dt><dd>{money(costs.network)}</dd></div> : <>
          <div><dt>Without an agreement</dt><dd>{money(costs.withoutAgreement)}</dd></div>
          <div><dt>If the exception is approved</dt><dd>{money(costs.sca)}</dd></div>
        </>}</dl></div>
      {!active.inNetwork && <button type="button" className="button primary" onClick={onCase}>See how we’d build your case <ArrowRight size={17}/></button>}
    </div>
    {calculator}
    <CostDetails key={active.provider.id} match={active} plan={plan}/>
  </div>;
  return <section className="workspace">
    <div className="page-heading"><h2>Your matches</h2>
      <p>{needs.location || "New York City"}{plan.insurer ? ` · ${insurers[plan.insurer]} ${plan.type}` : ""} <span className="sample-tag">Sample listings</span></p></div>
    <div className="browse-toolbar">
      <div className="segmented" aria-label="Filter by network">{([["all","All"],["network","In network"],["oon","Out of network"]] as const).map(([key,label]) =>
        <button type="button" key={key} aria-pressed={filter===key} onClick={() => {onFilter(key);setMore(false);}}>{label}</button>)}</div>
      <div className="segmented mobile-view" aria-label="Result view">
        <button type="button" aria-pressed={view==="list"} onClick={() => setView("list")}><List size={15}/> List</button>
        <button type="button" aria-pressed={view==="map"} onClick={() => setView("map")}><MapPin size={15}/> Map</button>
      </div>
    </div>
    {view==="list" && estimate}
    <div className={`result-grid view-${view}`}>
      <div className="result-list">
        {shown.length ? shown.map((match) => <MatchRow key={match.provider.id} match={match} active={active===match} onSelect={onSelect}/>) : <p className="empty">No sample listings for this filter.</p>}
        {matches.length>4 && <button type="button" className="subtle show-more" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Show fewer" : `Show all ${matches.length} results`} <ChevronDown size={14}/></button>}
      </div>
      <div className="map-panel"><ProviderMap matches={matches} selected={active?.provider.id ?? ""} onSelect={onSelect} location={needs.location}/>
        <div className="map-legend"><span><i className="pin-in"/> In network</span><span><i className="pin-out"/> Out of network</span><span>Estimated session fees</span></div>
      </div>
    </div>
    {view==="map" && estimate}
  </section>;
}
