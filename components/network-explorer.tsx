"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Brain, Building2, CalendarDays, ChevronDown, Globe, Languages, MapPin, Moon, Search, SlidersHorizontal, Sparkles, Star, UserRound, UsersRound, Video, Wrench, X } from "lucide-react";
import { defaultPrice, explore, filterSections, findTrait, leo, parseExplorerSearch, profileDetails, type Bounds, type Price } from "../lib/explore";
import { useCoverage } from "../lib/coverage";
import { locations, type Needs, type Provider } from "../lib/model";
import { interpret } from "../lib/interpret";
import { evidenceLabel, type MedicalRecords } from "../lib/records";

const ExplorerMap = dynamic(() => import("./explorer-map"), {ssr:false,loading:() => <div className="explorer-map"/>});
const icons = {language:Languages,gender:UserRound,parent:UsersRound,immigrant:Globe,focus:Brain,approach:Wrench,format:Building2,availability:CalendarDays,age:UsersRound};
const shades = [
  ["#efe0fb","#987dc0","#483354","#b57450"],["#fae8db","#b66f78","#5b3235","#daa67e"],
  ["#dcefe9","#5b9992","#314d55","#a76645"],["#e2ecfd","#6d88bf","#28385a","#e3b692"],
  ["#f4e3ee","#aa688c","#4f344b","#8e563a"],["#eae5fb","#7772bc","#3a3053","#c88e68"],
];

function ChoiceIcon({label,size=17}:{label:string;size?:number}) {
  const group = findTrait(label)?.group as keyof typeof icons;
  const Icon = label==="Evenings" ? Moon : label==="Telehealth" ? Video : icons[group] ?? Sparkles;
  return <Icon size={size} aria-hidden="true"/>;
}

function needsFrom(picked:string[],location:string):Needs {
  const needs = interpret("").needs;
  const groups:Partial<Record<string,keyof Needs>> = {language:"languages",focus:"specialties",approach:"modalities",gender:"gender",format:"formats",availability:"availability",age:"ages"};
  for (const label of picked) {
    const key = groups[findTrait(label)?.group ?? ""];
    const values = key && needs[key];
    if (Array.isArray(values)) values.push(label==="Sees teens" ? "Teens" : label==="Sees kids" ? "Children" : label);
  }
  return {...needs,location};
}

const customPrice = ({min,max}:Price) => min!==defaultPrice.min || max!==defaultPrice.max;

function FilterSource({records,label}:{records?:MedicalRecords|null;label:string}) {
  const source = evidenceLabel(records,label);
  return <small className="filter-source" data-backed={source==="Backed by your records"}>{source}</small>;
}

function FilterDialog({picked,price,center,radius,insurer,bounds,records,onClose,onApply}:{
  picked:string[];price:Price;center:string;radius:number;insurer:Parameters<typeof explore>[2];bounds:Bounds|null;
  records?:MedicalRecords|null;
  onClose:()=>void;onApply:(picked:string[],price:Price)=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft,setDraft] = useState(picked);
  const [limits,setLimits] = useState({min:String(price.min),max:String(price.max)});
  const range = {
    min:Math.max(defaultPrice.min,Math.min(Number(limits.min || defaultPrice.min),defaultPrice.max)),
    max:Math.max(defaultPrice.min,Math.min(Number(limits.max || defaultPrice.max),defaultPrice.max)),
  };
  function resetPrice() {setLimits({min:String(defaultPrice.min),max:String(defaultPrice.max)});}
  const [languages,setLanguages] = useState(false);
  const candidates = useMemo(() => explore(center,radius,insurer,draft,defaultPrice,bounds),[center,radius,insurer,draft,bounds]);
  const count = candidates.remaining.filter(({fee}) => fee>=range.min && fee<=range.max).length;
  const bins = Array.from({length:24},() => 0);
  for (const {fee} of candidates.remaining) bins[Math.min(23,Math.floor((fee-defaultPrice.min)/(defaultPrice.max-defaultPrice.min+1)*24))]++;
  const peak = Math.max(1,...bins);
  useEffect(() => {dialog.current?.showModal();},[]);

  const toggle = (label:string) => setDraft((prior) => {
    if (prior.includes(label)) return prior.filter((item) => item!==label);
    return [...prior.filter((item) => findTrait(label)?.group!=="gender" || findTrait(item)?.group!=="gender"),label];
  });
  const invalidPrice = range.min>range.max;

  return <dialog ref={dialog} className="filter-dialog" aria-labelledby="filter-heading" onCancel={(event) => {event.preventDefault();onClose();}} onClick={(event) => {if (event.target===event.currentTarget) onClose();}}>
    <div className="filter-shell">
      <header><h2 id="filter-heading">Filters</h2><button type="button" aria-label="Close filters" onClick={onClose}><X size={21}/></button></header>
      <div className="filter-body">
        <section><h3>Selected</h3><div className="filter-pills">
          {!draft.length && !customPrice(range) && <p className="filter-muted">Nothing selected yet.</p>}
          {draft.map((label) => <button type="button" key={label} aria-label={`Remove ${label}`} onClick={() => toggle(label)}>{label}<FilterSource records={records} label={label}/><X size={14}/></button>)}
          {customPrice(range) && !invalidPrice && <button type="button" aria-label="Remove price range" onClick={resetPrice}>${range.min} to ${range.max}<X size={14}/></button>}
        </div></section>
        <section><h3>Recommended for you</h3><div className="filter-recommended">
          {leo.map((label) => <button type="button" key={label} aria-pressed={draft.includes(label)} onClick={() => toggle(label)}><ChoiceIcon label={label} size={25}/>{label}<FilterSource records={records} label={label}/></button>)}
        </div></section>
        <section><h3>Price range</h3><p className="filter-muted">Estimated fee per session before insurance</p>
          <div className="price-histogram" aria-hidden="true">{bins.map((count,index) => <span key={index} style={{height:`${Math.max(4,100*count/peak)}%`}}/>)}</div>
          <div className="price-limits">
            <label>Minimum <span>$<input type="number" min={defaultPrice.min} max={defaultPrice.max} value={limits.min} onChange={(event) => setLimits({...limits,min:event.target.value})} onBlur={() => setLimits((prior) => ({...prior,min:String(range.min)}))}/></span></label>
            <label>Maximum <span>$<input type="number" min={defaultPrice.min} max={defaultPrice.max} value={limits.max} onChange={(event) => setLimits({...limits,max:event.target.value})} onBlur={() => setLimits((prior) => ({...prior,max:String(range.max)}))}/></span></label>
          </div>
          {invalidPrice && <p className="filter-muted" role="alert">Maximum must be at least the minimum.</p>}
        </section>
        {filterSections.map(({title,traits}) => <section key={title}>
          <h3>{title}</h3><div className="filter-pills">{(title==="Language"&&!languages ? traits.slice(0,4) : traits).map(({label}) =>
            <button type="button" key={label} aria-pressed={draft.includes(label)} onClick={() => toggle(label)}><ChoiceIcon label={label}/>{label}{records?.documented.includes(label) && <FilterSource records={records} label={label}/>}</button>)}</div>
          {title==="Language" && <button type="button" className="filter-more" aria-expanded={languages} onClick={() => setLanguages(!languages)}>{languages ? "Show fewer languages" : "Show more languages"}<ChevronDown size={15}/></button>}
        </section>)}
      </div>
      <footer><button type="button" className="filter-more" onClick={() => {setDraft([]);resetPrice();}}>Clear all</button>
        <button type="button" className="button primary" disabled={invalidPrice} onClick={() => onApply(draft,range)}>Show {count} {count===1 ? "therapist" : "therapists"}</button></footer>
    </div>
  </dialog>;
}

function Illustration({variant,index,initials}:{variant:number;index:number;initials:string}) {
  const [back,accent,ink] = shades[variant];
  return <svg viewBox="0 0 300 156" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="300" height="156" fill={back}/>
    <circle cx="220" cy="41" r="60" fill="#fff" opacity=".43"/>
    <path d="M0 134Q71 96 146 134T300 122V156H0Z" fill={accent} opacity=".28"/>
    {index===0 ? <>
      <path d="M0 115C67 115 84 24 148 24s91 76 152 76" fill="none" stroke={accent} strokeWidth="1.5" opacity=".7"/>
      <path d="M0 129C67 129 84 39 148 39s91 75 152 75" fill="none" stroke={accent} strokeWidth="1.5" opacity=".6"/>
      <circle cx="150" cy="73" r="43" fill={ink}/>
      <circle cx="150" cy="73" r="47" fill="none" stroke={ink} opacity=".33"/>
      <text x="150" y="83" fill="white" textAnchor="middle" fontSize="29" fontWeight="650" letterSpacing=".5">{initials}</text>
    </> : index===1 ? <>
      <path d="M70 117h160M99 121v18m103-18v18" stroke={ink} strokeWidth="6" strokeLinecap="round"/>
      <rect x="94" y="70" width="110" height="53" rx="14" fill={accent}/>
      <rect x="82" y="91" width="136" height="37" rx="12" fill={ink}/>
      <rect x="99" y="86" width="44" height="21" rx="5" fill={back}/>
      <rect x="158" y="86" width="44" height="21" rx="5" fill={back}/>
    </> : <>
      <rect x="87" y="38" width="126" height="84" rx="14" fill={accent}/>
      <rect x="99" y="49" width="102" height="57" rx="7" fill={back}/>
      <path d="M119 131h62m-40-10h19" stroke={ink} strokeWidth="7" strokeLinecap="round"/>
      <path d="M138 81l8 8 18-21" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
    </>}
  </svg>;
}

function ResultCard({provider,inNetwork,active,onHighlight,onCompare}:{
  provider:Provider;inNetwork:boolean;active:boolean;onHighlight:(id:string|null)=>void;onCompare:()=>void;
}) {
  const [image,setImage] = useState(0);
  const info = profileDetails(provider);
  return <article className={`therapist-card${active ? " is-highlighted" : ""}`} data-provider={provider.id}
    onMouseEnter={() => onHighlight(provider.id)} onMouseLeave={() => onHighlight(null)} onFocus={() => onHighlight(provider.id)}
    onBlur={(event) => {if (!event.currentTarget.contains(event.relatedTarget)) onHighlight(null);}}>
    <div className="therapist-art">
      <Illustration variant={info.art} index={image} initials={provider.name.split(/\s+/).slice(0,2).map((name) => name[0]).join("")}/>
      <span className={`listing-network${inNetwork ? " in-network" : ""}`}>{inNetwork ? "In network" : "Out of network"}</span>
      <div className="art-dots" aria-label="Profile illustrations">{["Portrait","Office","Telehealth"].map((name,index) =>
        <button type="button" key={name} aria-label={name} aria-pressed={index===image} onClick={() => setImage(index)}/>)}</div>
    </div>
    <div className="therapist-info">
      <div className="therapist-title"><h3>{provider.name}</h3><details className="therapist-reviews"><summary aria-label={`${info.rating.toFixed(1)} stars, ${info.reviews} reviews`}><Star size={13} fill="currentColor"/>{info.rating.toFixed(1)} ({info.reviews})</summary><p><strong>Sample review</strong><q>{info.review}</q></p></details></div>
      <p>{provider.credential} · {provider.neighborhood}</p>
      <p className="approval-history">{info.approvals} {info.approvals===1 ? "SCA" : "SCAs"} approved{info.lastApproved && ` · Last approved ${info.lastApproved}`}</p>
      <div className="therapist-card-footer"><span><strong>${provider.fee}</strong> est. / session</span><button type="button" onClick={onCompare}>Compare <ArrowRight size={13}/></button></div>
    </div>
  </article>;
}

export function NetworkExplorer({onContinue,onOutreach,records,contacted,canKeepTherapist,initialPicked=[]}:{
  onContinue:(needs:Needs,ids:string[],nearby:Provider[],id?:string)=>void;
  onOutreach:(location:string,matches:Provider[],mandarin:boolean)=>void;records:MedicalRecords|null;contacted:number;canKeepTherapist:boolean;initialPicked?:string[];
}) {
  const [center,setCenter] = useState("Park Slope");
  const [where,setWhere] = useState(center);
  const [radius,setRadius] = useState(5);
  const [picked,setPicked] = useState<string[]>(initialPicked);
  const [description,setDescription] = useState("");
  const [descriptionTraits,setDescriptionTraits] = useState<string[]>([]);
  const [descriptionLocation,setDescriptionLocation] = useState("");
  const [searchNote,setSearchNote] = useState("");
  const [price,setPrice] = useState(defaultPrice);
  const [filters,setFilters] = useState(false);
  const [followMap,setFollowMap] = useState(true);
  const [bounds,setBounds] = useState<Bounds|null>(null);
  const [latestBounds,setLatestBounds] = useState<Bounds|null>(null);
  const [areaRevision,setAreaRevision] = useState(0);
  const [highlight,setHighlight] = useState<string|null>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const insurer = useCoverage()?.insurer ?? "";
  const result = useMemo(() => explore(center,radius,insurer,picked,price,bounds),[center,radius,insurer,picked,price,bounds]);
  const matchIds = useMemo(() => new Set(result.remaining.map(({id}) => id)),[result.remaining]);
  const filterCount = picked.length+Number(customPrice(price));
  const initialArea = useMemo(() => locations.find(({name}) => name===center) ?? locations[0],[center]);
  const handleViewport = useCallback((next:Bounds) => {
    setLatestBounds(next);
    if (followMap) setBounds(next);
  },[followMap]);
  const highlightFromMap = useCallback((id:string|null) => {
    setHighlight(id);
    if (!id || !grid.current) return;
    const card = grid.current.querySelector<HTMLElement>(`[data-provider="${CSS.escape(id)}"]`);
    if (!card) return;
    const area = grid.current.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    if (rect.top<area.top || rect.bottom>area.bottom) grid.current.scrollTop += rect.top-area.top-4;
  },[]);

  function closeFilters() {setFilters(false);requestAnimationFrame(() => filterButton.current?.focus());}
  function resetViewport() {setBounds(null);setLatestBounds(null);setAreaRevision((prior) => prior+1);}
  function changeMapMode(value:boolean) {
    setFollowMap(value);
    if (value && latestBounds) setBounds(latestBounds);
  }
  function tryLeo() {
    setPicked(leo);setPrice(defaultPrice);setCenter("Park Slope");setWhere("Park Slope");setRadius(5);
    setDescription("");setDescriptionTraits([]);setDescriptionLocation("");setSearchNote("");
    resetViewport();
  }
  function describeSearch() {
    const {traits,location} = parseExplorerSearch(description);
    const prior = picked.filter((label) => !descriptionTraits.includes(label) &&
      !(traits.some((trait) => findTrait(trait)?.group==="gender") && findTrait(label)?.group==="gender"));
    const added = traits.filter((label) => !prior.includes(label));
    setDescriptionTraits(added);
    setPicked([...prior,...added]);
    if (location || descriptionLocation) changePlace(location || "Park Slope");
    setDescriptionLocation(location);
    setSearchNote(traits.length || location ? "Review the filters below. Remove anything that doesn’t fit." : "No supported filters found. Try a care need, language, visit format, or neighborhood.");
  }
  function changePlace(text:string) {
    setWhere(text);
    const place = locations.find(({name}) => name.toLowerCase()===text.trim().toLowerCase());
    if (place && place.name!==center) {setDescriptionLocation("");setCenter(place.name);resetViewport();}
  }
  function compare(id?:string,keep=false) {onContinue(needsFrom(picked,center),keep ? [] : [...matchIds],result.nearby,id);}
  const share = result.nearby.length ? result.remaining.length/result.nearby.length : 0;

  return <section className="explorer">
    <header className="explorer-head">
      <div><p className="benefit-eyebrow">NETWORK EXPLORER</p><h1 tabIndex={-1}>Find a therapist who fits</h1></div>
      <div className="explorer-search" aria-label="Therapist search">
        <label><MapPin size={18}/><span><strong>Where</strong><input aria-label="Where" list="search-neighborhoods" placeholder="Search neighborhoods" value={where} onFocus={(event) => event.target.select()} onChange={(event) => changePlace(event.target.value)} onBlur={() => setWhere(center)} onKeyDown={(event) => {if (event.key==="Enter") event.currentTarget.blur();}}/>
          <datalist id="search-neighborhoods">{locations.map(({name}) => <option key={name} value={name}/>)}</datalist></span></label>
        <label><Search size={17}/><span><strong>Distance</strong><select aria-label="Distance" value={bounds ? "map" : radius} onChange={(event) => {resetViewport();setRadius(Number(event.target.value));}}>
          {bounds && <option value="map" disabled>Map area</option>}{Array.from({length:25},(_,i) => i+1).map((miles) => <option key={miles} value={miles}>Within {miles} mi</option>)}
        </select></span></label>
        <button type="button" ref={filterButton} className="explorer-filter-button" aria-haspopup="dialog" onClick={() => setFilters(true)}><SlidersHorizontal size={17}/> Filters{filterCount>0 && <span>{filterCount}</span>}</button>
      </div>
    </header>
    <form className="explorer-description" onSubmit={(event) => {event.preventDefault();describeSearch();}}>
      <label htmlFor="therapist-description">Describe the therapist you want</label>
      <div><input id="therapist-description" className="short-input" value={description} maxLength={260}
        onChange={(event) => {setDescription(event.target.value);setSearchNote("");}} placeholder="In-person ADHD care near Park Slope, evenings, speaks Mandarin"/>
        <button className="button primary" type="submit" disabled={!description.trim()}><Search size={16}/> Search</button></div>
      {searchNote && <small className="fine-print" role="status">{searchNote}</small>}
    </form>
    <div className="explorer-summary">
      <div className="explorer-totals" aria-live="polite">
        <span className="explorer-dial" style={{background:`conic-gradient(#7656ef 0 ${share*100}%, #e9e2f7 ${share*100}% 100%)`}}><strong>{result.remaining.length}</strong></span>
        <div><strong>{result.remaining.length===1 ? "1 therapist fits" : `${result.remaining.length} therapists fit`}</strong><div className="network-totals"><span>{result.network} in network</span><span>{result.outOfNetwork} out of network</span></div></div>
      </div>
      <div className="explorer-shortcuts"><button type="button" className="button secondary" onClick={tryLeo}><Sparkles size={15}/> Try Leo</button></div>
    </div>
    <div className="explorer-records">
      <div>{records ? <div className="criteria-tags">{records.documented.map((label) => <span key={label}>{label}<FilterSource records={records} label={label}/></span>)}</div> : <span className="fine-print">Checking the directory is only the first step.</span>}</div>
      <div className="explorer-shortcuts">{records && canKeepTherapist && <button type="button" className="subtle" onClick={() => compare(records.therapistId,true)}>Compare my current therapist</button>}
        <button type="button" className="button secondary" onClick={() => onOutreach(center,result.remaining,picked.includes("Mandarin") || Boolean(records?.familyContext))}>{contacted ? `View outreach log (${contacted})` : "Reach out for me"}</button></div>
    </div>
    {(filterCount>0 || descriptionLocation) && <div className="explorer-applied" aria-label="Applied filters">
      {descriptionLocation && <button type="button" aria-label={`Remove ${descriptionLocation}`} onClick={() => {changePlace("Park Slope");setDescriptionLocation("");}}>Near {descriptionLocation}<X size={13}/></button>}
      {picked.map((label) => <button type="button" key={label} aria-label={`Remove ${label}`} onClick={() => setPicked((prior) => prior.filter((item) => item!==label))}>{label}<X size={13}/></button>)}
      {customPrice(price) && <button type="button" aria-label="Remove price range" onClick={() => setPrice(defaultPrice)}>${price.min} to ${price.max}<X size={13}/></button>}</div>}
    <div className="explorer-results">
      <div className="explorer-list">
        <p className="example-label">Sample profiles</p>
        <div className="therapist-grid" ref={grid} tabIndex={result.remaining.length ? 0 : undefined} role="region" aria-label="Therapist results">{result.remaining.map((provider) => <ResultCard key={provider.id}
          provider={provider} inNetwork={insurer!==""&&provider.insurers.includes(insurer)} active={highlight===provider.id} onHighlight={setHighlight} onCompare={() => compare(provider.id)}/>)}</div>
        {!result.remaining.length && <div className="explorer-empty"><Search size={25}/><h2>No exact matches here</h2><p>Try a wider area or loosen a filter. You can still compare the closest options and see how to make your case.</p><button type="button" className="button secondary" onClick={() => setFilters(true)}>Adjust filters</button></div>}
        <button type="button" className="button primary explorer-compare" onClick={() => compare()}>{result.remaining.length ? "Compare matches" : "See closest matches"}<ArrowRight size={16}/></button>
      </div>
      <div className="explorer-side">
        <div className="explorer-map-wrap">
          <label className="map-follow"><input type="checkbox" checked={followMap} onChange={(event) => changeMapMode(event.target.checked)}/> Search as I move the map</label>
          <ExplorerMap center={initialArea} radius={radius} areaRevision={areaRevision} pins={result.pins} highlighted={highlight ?? undefined} onViewport={handleViewport} onHighlight={highlightFromMap}
            onSelect={(id) => {if (matchIds.has(id)) compare(id);}} profilePreviews/>
        </div>
        <div className="map-key"><span className="key-network">In network</span><span className="key-out">Out of network</span><span>Estimated session fees</span></div>
      </div>
    </div>
    {filterCount>0 && <details className="explorer-breakdown"><summary>See how your filters narrowed the search</summary><ol>{result.steps.map(({label,total,network}) =>
      <li key={label}><span>{label}</span><span>{total} total · {network} in network</span></li>)}</ol></details>}
    {filters && <FilterDialog picked={picked} price={price} center={center} radius={radius} insurer={insurer} bounds={bounds} records={records} onClose={closeFilters}
      onApply={(choices,range) => {setPicked(choices);setPrice(range);closeFilters();}}/>}
  </section>;
}
