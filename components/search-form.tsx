import { useMemo, useState, type FormEvent } from "react";
import { ArrowRight, CalendarDays, Check, ChevronDown, Heart, MessageCircle, Plus, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { labels, options } from "../lib/interpret";
import { states } from "../lib/law";
import { boroughs, insurers, locations, presets, type Kind, type Needs, type Plan } from "../lib/model";

type SearchProps = {
  description: string;
  needs: Needs;
  setNeeds: (value:Needs) => void;
  setDescription: (value: string) => void;
  onContinue: () => void;
  onApply: () => void;
  onPreset: (description: string) => void;
};

export function DescribeSearch({ description, needs, setNeeds, setDescription, onContinue, onApply, onPreset }: SearchProps) {
  return <section className="builder">
    <header className="builder-heading"><span className="portal-kicker">NYC DEMO · NO PERSONAL DETAILS NEEDED</span><h1 tabIndex={-1}>Find a therapist who <em>fits you.</em></h1>
      <p>Build a picture of the care you’d like. Pick what matters and leave the rest open.</p></header>
    <TraitChoices needs={needs} setNeeds={setNeeds} builder/>
    <details className="disclosure builder-shortcut">
      <summary><MessageCircle size={17}/> Prefer to describe it?<ChevronDown className="disclosure-icon" size={16}/></summary>
      <form className="disclosure-body builder-text" onSubmit={(event) => {event.preventDefault();onApply();}}>
        <label htmlFor="description">What would make therapy feel right for you?</label>
        <textarea id="description" value={description} maxLength={1200} onChange={(event) => setDescription(event.target.value)} placeholder="I’d feel more comfortable seeing someone who speaks Spanish, in person near Park Slope…"/>
        <button className="button secondary" type="submit" disabled={!description.trim()}><Sparkles size={15}/> Add to my profile</button>
      </form>
    </details>
    <div className="builder-actions"><div className="examples">{presets.map((preset) => <button className="example" key={preset.name} type="button" onClick={() => onPreset(preset.description)}><Sparkles size={13}/>{preset.name}</button>)}</div>
      <button className="button primary" type="button" onClick={onContinue}>Continue to insurance <ArrowRight size={17}/></button>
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

const groups = [
  {id:"focus",label:"What they help with",icon:Heart,categories:["specialties"]},
  {id:"approach",label:"How they work",icon:SlidersHorizontal,categories:["modalities"]},
  {id:"person",label:"Who they are",icon:MessageCircle,categories:["languages","gender","ages"]},
  {id:"logistics",label:"When and where",icon:CalendarDays,categories:["formats","availability","location"]},
] as const;
type Category = Kind|"location";
function TraitChoices({ needs, setNeeds, builder=false }: Pick<ReviewProps,"needs"|"setNeeds">&{builder?:boolean}) {
  const [category,setCategory] = useState<Category>("specialties");
  const [query,setQuery] = useState("");
  const group = groups.find((item) => item.categories.some((kind) => kind===category)) ?? groups[0];
  const visibleAreas = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return locations.filter((place) => [place.name,place.borough,place.zip].some((entry) => entry.toLowerCase().includes(needle)));
  },[query]);
  const areas = query.trim() ? boroughs.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase())) : boroughs;
  const toggle = (kind: Kind, value: string) => setNeeds({ ...needs, [kind]:needs[kind].includes(value) ? needs[kind].filter((item) => item !== value) : [...needs[kind],value] });
  const selections = groups.map((item) => ({...item,values:item.categories.flatMap((kind:Category) => (
    kind==="location" ? (needs.location ? [needs.location] : []) : needs[kind]
  ).map((value) => ({kind,value})))}));
  const count = selections.reduce((total,item) => total+item.values.length,Number(needs.continuity));
  const snapshot = <div className="trait-snapshot" aria-label="Your selected preferences">
    {builder && <div className="avatar-row"><div className="therapist-avatar" data-active={count>0} aria-hidden="true"><span/><div><i/><i/><b/></div></div>
      <div><h2>Your therapist</h2><p className="muted" role="status">{count ? `${count} ${count===1 ? "preference" : "preferences"} added` : "Your profile starts here"}</p></div></div>}
    {!builder && !count && <p className="muted">No preferences yet. You can add some or keep it open.</p>}
    {selections.filter((item) => builder || item.values.length).map(({id,label,icon:Icon,values}) => <div key={id} className="snapshot-group" data-tone={id}>
      <strong><Icon size={15}/>{label}</strong>
      {values.length ? <div className="chips">{values.map(({kind,value}) => <button type="button" className="chip selected" key={kind+value} aria-label={`Remove ${value}`}
        onClick={() => kind==="location" ? setNeeds({...needs,location:""}) : toggle(kind,value)}>{value}<X size={13}/></button>)}</div> : <small>Open to options</small>}
    </div>)}
    {needs.continuity && <button type="button" className="chip selected" aria-label="Remove current therapist preference" onClick={() => setNeeds({...needs,continuity:false})}>Keep my therapist<X size={13}/></button>}
  </div>;
  const controls = <div className="trait-controls" data-tone={group.id}>
      <div className="trait-groups" aria-label="Preference groups">{groups.map(({id,label,icon:Icon,categories}) =>
        <button key={id} type="button" data-tone={id} aria-pressed={group.id===id} onClick={() => setCategory(categories[0])}><Icon size={17}/>{label}</button>)}</div>
      <div className="trait-picker">
        {group.categories.length>1 && <div className="chips" aria-label="Preference categories">{group.categories.map((kind) =>
          <button key={kind} type="button" className="chip category" aria-pressed={category===kind} onClick={() => setCategory(kind)}>{kind==="location" ? "Area" : labels[kind]}</button>)}</div>
        }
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
      </div>
      <label className="check-row"><input type="checkbox" checked={needs.continuity} onChange={(event) => setNeeds({...needs,continuity:event.target.checked})}/>I want to keep a therapist I already see</label>
  </div>;
  return builder ? <div className="builder-layout">{snapshot}{controls}</div> : <>{snapshot}<details className="preferences disclosure">
    <summary><Plus size={16}/> Add or change preferences <ChevronDown className="disclosure-icon" size={16}/></summary>
    <div className="disclosure-body">{controls}</div>
  </details></>;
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
