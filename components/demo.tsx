"use client";

import dynamic from "next/dynamic";
import {useCallback,useMemo,useState,type FormEvent} from "react";
import {ArrowDown,ArrowLeft,ArrowRight,CalendarDays,Check,ChevronRight,ClipboardList,Copy,FileText,HeartHandshake,Info,MapPin,Printer,Search,ShieldCheck,Sparkles,X} from "lucide-react";
import {insurers,boroughs,locations,providers,presets,emptyPlan,type Kind,type Needs,type Plan} from "../lib/model";
import {interpret,kinds,labels,options} from "../lib/interpret";
import {networkGap,rankProviders,type Match} from "../lib/match";
import {demoBenefits,estimateCosts} from "../lib/cost";
import {federal,stateRule,states} from "../lib/law";
import {assessCase,buildPacket} from "../lib/case";

const ProviderMap = dynamic(() => import("./provider-map"), {ssr:false,loading:() => <div className="map map-loading">Loading the map…</div>});
const money = (value:number) => value.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:Number.isInteger(value) ? 0 : 2});
type Step = "describe" | "results" | "case";
type Packet = ReturnType<typeof buildPacket>;

function status(match:Match) {
  if (match.inNetwork && match.provider.openingDays !== null) return {label:"In network · has openings",tone:"green"};
  if (match.inNetwork) return {label:"In network · no opening",tone:"gray"};
  return {label:match.provider.openingDays === null ? "Out of network · no opening" : "Out of network",tone:match.provider.openingDays === null ? "gray" : "amber"};
}
function Brand() {
  return <div className="brand"><span className="brand-icon"><HeartHandshake size={20}/></span><span>Keep My Therapist</span></div>;
}
function HeroArt() {
  return <div className="hero-art" aria-hidden="true">
    <svg viewBox="0 0 440 290" fill="none">
      <defs><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" stroke="#b8d9cc" strokeWidth=".6" opacity=".65"/></pattern></defs>
      <rect x="0" width="440" height="290" fill="url(#grid)" />
      <path d="M72 267c-30-36-58-71-42-107 10-23 50-14 61-49 11-38 46-77 94-68 33 5 40 27 64 23 30-5 47-31 92-21 48 11 79 57 68 99-8 31-52 45-51 79 1 28-24 37-63 36-72-1-103-7-145 12-30 14-60 17-78-4Z" fill="#dcf0e7"/>
      <path d="M65 207c53-17 75-3 110-25 28-17 11-42 48-56 28-10 59 12 90-10 17-12 23-32 44-54" stroke="#4b9b83" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 8"/>
      <circle cx="68" cy="206" r="9" fill="#fff" stroke="#4b9b83" strokeWidth="2"/>
      <circle cx="357" cy="62" r="8" fill="#fff" stroke="#4b9b83" strokeWidth="2"/>
      <path d="M298 101c0 21-30 47-30 47s-30-26-30-47a30 30 0 1 1 60 0Z" fill="#137968"/><circle cx="268" cy="100" r="10" fill="#e5f5ed"/>
      <path d="M179 164c0 14-20 32-20 32s-20-18-20-32a20 20 0 1 1 40 0Z" fill="#e4ad69"/><circle cx="159" cy="164" r="6.5" fill="#fff4df"/>
      <path d="M323 184h16m-8-8v16M107 77h14m-7-7v14" stroke="#5aa08d" strokeWidth="2" strokeLinecap="round"/>
    </svg>
    <div className="art-note art-first"><span><MapPin size={16}/></span><div>Find your fit<small>Care that works for you</small></div></div>
    <div className="art-note art-second"><span><ShieldCheck size={17}/></span><div>Know your options<small>Before you book</small></div></div>
  </div>;
}

export default function Demo() {
  const [step,setStep] = useState<Step>("describe");
  const [description,setDescription] = useState("");
  const [plan,setPlan] = useState<Plan>(emptyPlan);
  const [needs,setNeeds] = useState<Needs|null>(null);
  const [selected,setSelected] = useState("");
  const [filter,setFilter] = useState<"all"|"network">("all");
  const [packet,setPacket] = useState<Packet>([]);
  const [copyStatus,setCopyStatus] = useState("");
  const [error,setError] = useState("");
  const ranked = useMemo(() => needs ? rankProviders(providers,needs,plan) : [],[needs,plan]);
  const shown = useMemo(() => (filter === "network" ? ranked.filter((item) => item.inNetwork) : ranked).slice(0,24),[filter,ranked]);
  const active = ranked.find((item) => item.provider.id === selected) ?? shown[0];
  const gap = useMemo(() => needs ? networkGap(ranked,needs,plan) : null,[needs,plan,ranked]);
  const select = useCallback((id:string) => setSelected(id),[]);

  function go(next:Step) { setStep(next); window.scrollTo({top:0,behavior:"instant"}); }
  function loadPreset(text:string) {
    const parsed = interpret(text);
    setDescription(text); setNeeds(parsed.needs); setPlan({...emptyPlan,...parsed.plan}); setError("");
  }
  function review(event:FormEvent) {
    event.preventDefault();
    if (!description.trim() && !needs) { setError("Tell us a little about the therapist you’re looking for."); return; }
    if (!needs) {
      const parsed = interpret(description);
      setNeeds(parsed.needs); setPlan({...emptyPlan,...parsed.plan,...(plan.insurer ? {insurer:plan.insurer} : {}),...(plan.type ? {type:plan.type} : {}),...(plan.funding !== "unknown" ? {funding:plan.funding} : {}),state:plan.state});
    } else {
      if (!plan.insurer || !plan.type) { setError("Choose an insurer and plan type to see your options."); return; }
      setSelected(""); setFilter("all"); go("results");
    }
    setError("");
  }
  function updateNeeds(kind:Kind,value:string,remove=false) {
    setNeeds((previous) => previous ? {...previous,[kind]:remove ? previous[kind].filter((item) => item !== value) : [...new Set([...previous[kind],value])]} : previous);
  }
  function startCase() {
    if (!active || !needs) return;
    setPacket(buildPacket(active,needs,plan)); setCopyStatus(""); go("case");
  }
  async function copy() {
    try { await navigator.clipboard.writeText(packet.map((part) => `${part.title}\n${part.content}`).join("\n\n")); setCopyStatus("Copied to clipboard."); }
    catch { setCopyStatus("Clipboard unavailable. Select the draft text to copy it, or print the packet."); }
  }
  const rule = stateRule(plan.state);
  const experience = active && needs && gap ? assessCase(gap,active,needs,plan) : null;
  const benefits = plan.type ? demoBenefits(plan.type) : null;
  const costs = active && benefits ? estimateCosts(active.provider.fee,benefits) : null;
  return <>
    <header className="site-header no-print"><div className="shell header-inner"><Brand/><span className="demo-badge"><span/> NYC demo</span></div></header>
    <main className="shell">
      <nav className="steps no-print" aria-label="Progress">
        {([["describe","Your needs"],["results","Your options"],["case","Your request"]] as const).map(([key,label],i) => <div className="step-wrap" key={key}>{i > 0 && <ChevronRight size={15}/>}<span className={`step ${key===step ? "current" : ""}`} aria-current={key === step ? "step" : undefined}><span>{i + 1}</span>{label}</span></div>)}
      </nav>
      {step === "describe" && <>
        <section className="hero"><div className="hero-copy">
          <div className="eyebrow"><span/> THERAPY, ON YOUR TERMS</div>
          <h1>Find a therapist<br/>who <em>fits you.</em></h1>
          <p>Tell us what you need. See who fits, what it could cost, and what to do if your plan doesn’t cover the right person.</p>
        </div><HeroArt/></section>
        <form className="panel describe" onSubmit={review}>
          <div className="section-intro"><div className="icon-box"><Search size={21}/></div><div><h2>What are you looking for?</h2><p>Start in your own words. You can adjust the details before searching.</p></div></div>
          <label className="field-label" htmlFor="description">Describe your ideal therapist</label>
          <textarea id="description" placeholder="I’m looking for an in-person therapist near Park Slope who treats OCD, speaks Spanish, and has evening appointments…" value={description}
            onChange={(event) => {setDescription(event.target.value); setNeeds(null); setError("");}} maxLength={1200}/>
          <div className="examples"><span><Sparkles size={15}/> Try an example</span>{presets.map((preset) => <button type="button" className="pill" key={preset.name} onClick={() => loadPreset(preset.description)}>{preset.name}<ArrowRight size={13}/></button>)}</div>
          {needs && <section className="preferences">
            <div className="inline-heading"><h3>Here’s what we heard</h3><span className="micro">Add or remove anything</span></div>
            <div className="chips">{kinds.flatMap((kind) => needs[kind].map((value) => <button type="button" className="chip" key={kind+value} onClick={() => updateNeeds(kind,value,true)} aria-label={`Remove ${value}`}>{value}<X size={13}/></button>))}</div>
            <div className="form-grid preferences-grid">
              <label>Area or ZIP<select value={needs.location} onChange={(event) => setNeeds({...needs,location:event.target.value})}><option value="">Anywhere in NYC</option>
                {needs.location && ![...boroughs,...locations.map((location) => location.name)].includes(needs.location) && <option value={needs.location}>{needs.location} (not mapped)</option>}
                {boroughs.map((area) => <option key={area}>{area}</option>)}{locations.map((location) => <option key={location.zip} value={location.name}>{location.name} · {location.zip}</option>)}</select></label>
              <label>Add a preference<select value="" onChange={(event) => {const [kind,value] = event.target.value.split("|"); if (kind && value) updateNeeds(kind as Kind,value);}}><option value="">Choose a preference</option>
                {kinds.map((kind) => <optgroup key={kind} label={labels[kind]}>{options[kind].filter((value) => !needs[kind].includes(value)).map((value) => <option key={value} value={`${kind}|${value}`}>{value}</option>)}</optgroup>)}</select></label>
            </div>
            <label className="checkbox"><input type="checkbox" checked={needs.continuity} onChange={(event) => setNeeds({...needs,continuity:event.target.checked})}/> I’m looking to keep a therapist I already see</label>
          </section>}
          <div className="insurance"><h3><ShieldCheck size={18}/> Your insurance</h3><div className="form-grid">
            <label>Insurer<select value={plan.insurer} onChange={(event) => setPlan({...plan,insurer:event.target.value as Plan["insurer"]})}><option value="">Choose insurer</option>{Object.entries(insurers).map(([key,name]) => <option value={key} key={key}>{name}</option>)}</select></label>
            <label>Plan type<select value={plan.type} onChange={(event) => setPlan({...plan,type:event.target.value as Plan["type"]})}><option value="">Choose plan type</option><option>PPO</option><option>EPO</option><option>HMO</option></select></label>
            <label>Plan funding<select value={plan.funding} onChange={(event) => setPlan({...plan,funding:event.target.value as Plan["funding"]})}><option value="unknown">Not sure</option><option value="fully-insured">Fully insured</option><option value="self-funded">Self-funded (ERISA)</option></select></label>
            <label>Plan state<select value={plan.state} onChange={(event) => setPlan({...plan,state:event.target.value})}>{states.map((state) => <option key={state.code} value={state.code}>{state.name}</option>)}</select></label>
          </div></div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="form-footer"><span><Info size={15}/> No account or personal details needed.</span><button className="button primary" type="submit">{needs ? "Find my matches" : "Review my search"}<ArrowRight size={17}/></button></div>
        </form>
      </>}
      {step === "results" && needs && gap && <>
        <div className="page-title"><button className="back" onClick={() => go("describe")}><ArrowLeft size={16}/> Edit search</button><div className="eyebrow"><span/> YOUR OPTIONS</div><h1>Care that fits your life.</h1><p>{needs.location || "New York City"} {plan.insurer ? `· ${insurers[plan.insurer]} ${plan.type}` : ""} · Fictional directory</p></div>
        <section className="result-grid">
          <div className="panel matches"><div className="matches-head"><div><h2>Therapist matches</h2><p>Ranked by what you asked for</p></div><div className="segmented" aria-label="Match filter"><button aria-pressed={filter === "all"} onClick={() => {setFilter("all");setSelected("");}}>All</button><button aria-pressed={filter === "network"} onClick={() => {setFilter("network");setSelected("");}}>In network</button></div></div>
            <div className="match-list">{shown.length ? shown.map((match) => {
              const {provider} = match;
              const state = status(match);
              return <button key={provider.id} className={`match ${active?.provider.id === provider.id ? "active" : ""}`} aria-pressed={active?.provider.id === provider.id} onClick={() => select(provider.id)}>
                <div className="avatar">{provider.name.split(" ").map((name) => name[0]).slice(0,2).join("")}</div><div className="match-main"><strong>{provider.name} <small>{provider.credential}</small></strong><div>{provider.neighborhood} · {provider.borough}</div><span className={`status ${state.tone}`}>{state.label}</span></div>
                <span className="fit">{match.fit !== null ? <><strong>{match.fit}%</strong><small>fit</small></> : <small>No criteria</small>}</span>
              </button>;
            }) : <p className="empty">No in-network listings in this sample.</p>}</div>
          </div>
          <div className="panel map-panel">
            <ProviderMap matches={shown} selected={active?.provider.id ?? ""} onSelect={select} location={needs.location}/>
            <div className="legend"><span><i className="dot green"/> In network, open</span><span><i className="dot gray"/> No opening</span><span><i className="dot amber"/> Out of network, open</span></div>
          </div>
        </section>
        {active && costs && benefits && <section className="panel detail">
          <div className="section-intro"><div className="icon-box"><MapPin size={21}/></div><div><h2>{active.provider.name} <small>{active.provider.credential}</small></h2><p>{active.provider.neighborhood} · {active.provider.formats.join(" / ")}{active.distance !== null ? ` · ${active.distance.toFixed(1)} mi straight line` : ""}</p></div></div>
          <div className="detail-facts"><span><CalendarDays size={16}/>{active.provider.openingDays === null ? "No sample opening" : `Sample opening in ${active.provider.openingDays} business days`}</span>
            {active.reasons.length > 0 && <span><Check size={16}/> {active.reasons.join(" · ")}</span>}
            {active.missing.length > 0 && <span><Info size={16}/> Not a full match for: {active.missing.join(", ")}</span>}</div>
          <h3>Estimated cost per session</h3>
          <div className="cost-grid">
            {active.inNetwork ? <div className="cost accent-cost"><span>In network</span><strong>{money(costs.network)}</strong><small>{benefits.inNetworkCopay === null ? `${benefits.inNetworkCoinsurance*100}% sample coinsurance` : "Sample copay"}</small></div> : <>
              <div className="cost"><span>Provider’s fee</span><strong>{money(costs.fee)}</strong><small>Before any reimbursement</small></div>
              <div className="cost"><span>Without an agreement</span><strong>{money(costs.withoutAgreement)}</strong><small>{benefits.outOfNetworkCovered ? `${money(costs.reimbursement)} estimated reimbursement now` : "No out-of-network benefit assumed"}</small></div>
              <div className="cost accent-cost"><span>With an approved agreement</span><strong>{money(costs.sca)}</strong><small>Sample in-network cost-sharing</small></div>
            </>}
          </div>
          {!active.inNetwork && benefits.outOfNetworkCovered && <details className="explain"><summary>How estimated reimbursement works</summary><p>Example: {money(benefits.outOfNetworkDeductible)} deductible remaining, {money(costs.allowed)} allowed for this visit, and {benefits.outOfNetworkCoinsurance*100}% member coinsurance. After the deductible is met, the plan would pay {money(costs.reimbursementAfterDeductible)} and you would pay {money(costs.afterDeductible)}, including any amount billed above the allowed rate.</p></details>}
          <p className="micro">Illustrative benefits, not a quote. Confirm your actual benefits, plan network and provider rate before booking.</p>
        </section>}
        <section className="panel gap">
          <div className="section-intro"><div className="icon-box"><ClipboardList size={21}/></div><div><h2>Where the network falls short</h2><p>Each step shows what’s left in the sample directory.</p></div></div>
          <div className="funnel">{[
            ["Listed in network",gap.listed.length],["Match care and language needs",gap.clinical.length],[gap.wait ? `Have an opening within ${gap.wait} business days` : "Have a listed opening",gap.timely.length],
            [needs.formats.length === 1 && needs.formats[0] === "In person" ? "Can see you in person" : "Match your visit format",gap.usable.length],["Also match your schedule and preferences",gap.preferences.length],
          ].map(([label,count],i) => <div className="funnel-row" key={label}><span>{i+1}</span><div><strong>{label}</strong><div className="funnel-track"><i style={{width:`${gap.listed.length ? Number(count)/gap.listed.length*100 : 0}%`}}/></div></div><strong>{count}</strong></div>)}</div>
          <p className="micro">Sample counts cover the NYC index. They don’t prove a real gap or account for actual travel time. Verify availability and routes with your insurer.</p>
        </section>
        {active && !active.inNetwork && experience && <section className="panel action-panel">
          <div className="section-intro"><div className="icon-box"><ShieldCheck size={21}/></div><div><h2>Could your plan make an exception?</h2><p>A single case agreement can let you see an out-of-network therapist at in-network cost if your plan and therapist agree.</p></div></div>
          <div className="score-block"><div><span className="micro">DEMO CASE STRENGTH</span><h3>{experience.band}</h3></div><strong>{experience.score}<small> / 100</small></strong></div>
          <meter min={0} max={100} value={experience.score} aria-label="Illustrative case strength"/>
          <p className="micro">This score explains the sample evidence. It isn’t an approval probability or a promise.</p>
          <ul className="factors">{experience.factors.slice(0,3).map((factor) => <li key={factor.label}><strong>{factor.label}</strong><span>{factor.detail}</span><b>+{factor.points}</b></li>)}</ul>
          <details className="explain"><summary>See all factors and what would help</summary><ul>{experience.factors.map((factor) => <li key={factor.label}><strong>{factor.label} (+{factor.points}):</strong> {factor.detail}</li>)}</ul><ul>{experience.next.map((tip) => <li key={tip}>{tip}</li>)}</ul></details>
          <div className="form-footer"><span><Info size={15}/> {rule?.name ?? "Plan state"} · {plan.funding === "fully-insured" ? "Fully insured" : plan.funding === "self-funded" ? "Self-funded" : "Funding not confirmed"}</span><button className="button primary" onClick={startCase}>Build my request<ArrowRight size={17}/></button></div>
        </section>}
      </>}
      {step === "case" && <>
        <div className="page-title no-print"><button className="back" onClick={() => go("results")}><ArrowLeft size={16}/> Back to options</button><div className="eyebrow"><span/> YOUR REQUEST</div><h1>Make your case.</h1><p>Edit the draft, add real evidence, and review it with your therapist before you send anything.</p></div>
        <section className="panel packet">
          <div className="section-intro"><div className="icon-box"><FileText size={21}/></div><div><h2>Single case agreement packet</h2><p>Demo draft · Not for submission</p></div></div>
          <div className="packet-actions no-print"><button className="button secondary" onClick={copy}><Copy size={16}/> Copy packet</button><button className="button primary" onClick={() => window.print()}><Printer size={16}/> Print / Save PDF</button><span role="status">{copyStatus}</span></div>
          {packet.map((part,i) => <div key={part.title} className="packet-part"><label htmlFor={`packet-${i}`}>{part.title}</label><textarea className="no-print" id={`packet-${i}`} rows={i === 0 ? 15 : 8} value={part.content} onChange={(event) => {setCopyStatus("");setPacket((previous) => previous.map((item,index) => index === i ? {...item,content:event.target.value} : item));}}/><div className="print-only">{part.content}</div></div>)}
        </section>
        <section className="panel laws no-print"><h2>Rules used in this draft</h2><p>{rule?.name}: {rule?.classification}. {rule?.verification}.</p>
          <div className="law-links">{[...(rule?.citations ?? []),...federal].map((link) => <a key={link.name} href={link.url} target="_blank" rel="noreferrer">{link.name}<ArrowDown size={13}/></a>)}</div>
          <p className="micro">Educational information, not legal advice. Confirm the law and plan terms before submitting anything.</p>
        </section>
      </>}
    </main>
    <footer className="shell site-footer no-print"><Brand/><p>Demo only. Therapist profiles, availability, network status, and prices are fictional. Nothing is submitted to an insurer.</p></footer>
  </>;
}
