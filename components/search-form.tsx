import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Check, ChevronDown, Plus, Sparkles, X } from "lucide-react";
import { kinds, labels, options } from "../lib/interpret";
import { states } from "../lib/law";
import { boroughs, insurers, locations, presets, type Kind, type Needs, type Plan } from "../lib/model";

type SearchProps = {
  description: string;
  setDescription: (value: string) => void;
  onContinue: () => void;
  onPreset: (description: string) => void;
};

export function DescribeSearch({ description, setDescription, onContinue, onPreset }: SearchProps) {
  return <section className="intro">
    <div className="intro-content">
      <div className="sun-face" aria-hidden="true"><i/><i/><b/></div>
      <h1 tabIndex={-1}>Find a therapist<br className="desktop-break"/> who <em>fits you.</em></h1>
      <p>Tell us what you need. We’ll help you find care and understand what your plan may cover.</p>
      <form className="prompt" onSubmit={(event) => {event.preventDefault(); onContinue();}}>
        <label htmlFor="description">What are you looking for?</label>
        <textarea id="description" value={description} maxLength={1200} onChange={(event) => setDescription(event.target.value)} placeholder="I’m looking for an in-person therapist in Brooklyn who speaks Spanish…"/>
        <div className="prompt-footer">
          <div className="examples">{presets.map((preset) => <button className="example" key={preset.name} type="button" onClick={() => onPreset(preset.description)}><Sparkles size={13}/>{preset.name}</button>)}</div>
          <button className="button primary" type="submit">Continue <ArrowRight size={17}/></button>
        </div>
      </form>
      <p className="fine-print">NYC demo. No personal details needed.</p>
    </div>
  </section>;
}

type ReviewProps = {
  needs: Needs;
  plan: Plan;
  setNeeds: (value: Needs) => void;
  setPlan: (value: Plan) => void;
  error: string;
  onSubmit: (event: FormEvent) => void;
};

function TraitChoices({ needs, setNeeds }: Pick<ReviewProps,"needs"|"setNeeds">) {
  const [category,setCategory] = useState<Kind|"location">("specialties");
  const [query,setQuery] = useState("");
  const visibleAreas = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return locations.filter((place) => [place.name,place.borough,place.zip].some((entry) => entry.toLowerCase().includes(needle)));
  },[query]);
  const areas = query.trim() ? boroughs.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase())) : boroughs;
  const toggle = (kind: Kind, value: string) => setNeeds({ ...needs, [kind]:needs[kind].includes(value) ? needs[kind].filter((item) => item !== value) : [...needs[kind],value] });
  const entries = kinds.flatMap((kind) => needs[kind].map((value) => ({kind,value})));
  return <>
    {entries.length || needs.location || needs.continuity ? <div className="chips" aria-label="Your selected preferences">
      {entries.map(({kind,value}) => <button type="button" className="chip selected" key={kind+value} aria-label={`Remove ${value}`} onClick={() => toggle(kind,value)}>{value}<X size={13}/></button>)}
      {needs.location && <button type="button" className="chip selected" aria-label={`Remove ${needs.location}`} onClick={() => setNeeds({...needs,location:""})}>{needs.location}<X size={13}/></button>}
      {needs.continuity && <button type="button" className="chip selected" aria-label="Remove current therapist preference" onClick={() => setNeeds({...needs,continuity:false})}>Keep my therapist<X size={13}/></button>}
    </div> : <p className="muted">No preferences yet. You can add some or keep it open.</p>}
    <details className="preferences disclosure">
      <summary><Plus size={16}/> Add or change preferences <ChevronDown className="disclosure-icon" size={16}/></summary>
      <div className="disclosure-body">
        <div className="chips" aria-label="Preference categories">{[...kinds,"location" as const].map((kind) =>
          <button key={kind} type="button" className="chip category" aria-pressed={category===kind} onClick={() => setCategory(kind)}>{kind==="location" ? "Area" : labels[kind]}</button>)}</div>
        {category==="location" ? <>
          <label className="sr-only" htmlFor="area-query">Find a neighborhood or ZIP</label>
          <input id="area-query" className="short-input" placeholder="Neighborhood, borough or ZIP" value={query} onChange={(event) => setQuery(event.target.value)}/>
          <div className="chips locations">
            {!query.trim() && <button type="button" className="chip" aria-pressed={!needs.location} onClick={() => setNeeds({...needs,location:""})}>Anywhere in NYC</button>}
            {areas.map((area) => <button className="chip" type="button" aria-pressed={area===needs.location} key={area} onClick={() => setNeeds({...needs,location:area})}>{area}</button>)}
            {visibleAreas.map((place) => <button className="chip" type="button" aria-pressed={place.name===needs.location} key={place.zip} onClick={() => setNeeds({...needs,location:place.name})}>{place.name}</button>)}
            {!areas.length && !visibleAreas.length && <span className="muted">No matching NYC area in this demo.</span>}
          </div>
        </> : <div className="chips trait-options">{options[category].map((value) =>
          <button type="button" className="chip" aria-pressed={needs[category].includes(value)} key={value} onClick={() => toggle(category,value)}>{value}{needs[category].includes(value) && <Check size={13}/>}</button>)}</div>}
        <label className="check-row"><input type="checkbox" checked={needs.continuity} onChange={(event) => setNeeds({...needs,continuity:event.target.checked})}/>I want to keep a therapist I already see</label>
      </div>
    </details>
  </>;
}

export function ReviewSearch({needs,plan,setNeeds,setPlan,error,onSubmit}: ReviewProps) {
  return <form className="narrow review-form" onSubmit={onSubmit}>
    <div className="page-heading"><h1 tabIndex={-1}>Let’s check the details.</h1><p>Keep what matters to you, then tell us which plan to check.</p></div>
    <section className="review-section">
      <h2>Your preferences</h2>
      <TraitChoices needs={needs} setNeeds={setNeeds}/>
    </section>
    <section className="review-section">
      <h2>Your insurance</h2>
      <div className="coverage-row">
        <div className="field"><label htmlFor="insurer">Insurance company</label>
          <select id="insurer" value={plan.insurer} onChange={(event) => setPlan({...plan,insurer:event.target.value as Plan["insurer"]})}>
            <option value="">Choose your insurer</option>{Object.entries(insurers).map(([key,name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </div>
        <fieldset className="field"><legend>Plan type</legend><div className="chips">{(["PPO","EPO","HMO"] as const).map((type) =>
          <button type="button" className="chip" aria-pressed={plan.type===type} key={type} onClick={() => setPlan({...plan,type})}>{type}</button>)}</div></fieldset>
      </div>
      <details className="disclosure">
        <summary>Plan state and funding <span className="summary-meta">{plan.state} · {plan.funding==="fully-insured" ? "Fully insured" : plan.funding==="self-funded" ? "Self-funded" : "Not sure"}</span><ChevronDown className="disclosure-icon" size={16}/></summary>
        <div className="disclosure-body coverage-row">
          <div className="field"><label htmlFor="plan-state">Plan state</label>
            <select id="plan-state" value={plan.state} onChange={(event) => setPlan({...plan,state:event.target.value})}>
              {states.map((state) => <option key={state.code} value={state.code}>{state.name}</option>)}
            </select>
          </div>
          <fieldset className="field"><legend>Plan funding</legend><div className="chips">{([["unknown","Not sure"],["fully-insured","Fully insured"],["self-funded","Self-funded (ERISA)"]] as const).map(([funding,label]) =>
            <button className="chip" type="button" aria-pressed={plan.funding===funding} key={funding} onClick={() => setPlan({...plan,funding})}>{label}</button>)}</div></fieldset>
        </div>
      </details>
    </section>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="screen-actions"><button type="submit" className="button primary">Find my matches <ArrowRight size={17}/></button></div>
  </form>;
}
