"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type DragEvent } from "react";
import { ArrowRight, Brain, Building2, CalendarDays, Check, Globe, Languages, Moon, RotateCcw, Sparkles, UserRound, UsersRound, Wrench, X } from "lucide-react";
import { explore, findTrait, tileOf, traitGroups } from "../lib/explore";
import { useCoverage } from "../lib/coverage";
import { locations, type Needs } from "../lib/model";
import { interpret } from "../lib/interpret";

const ExplorerMap = dynamic(() => import("./explorer-map"), { ssr: false, loading: () => <div className="explorer-map"/> });
const icons = {language:Languages,gender:UserRound,parent:UsersRound,immigrant:Globe,focus:Brain,approach:Wrench,inperson:Building2,evenings:Moon,weekends:CalendarDays,age:UsersRound};
const leo = ["ADHD", "In person", "Man", "Mandarin"];

function needsFrom(picked: string[], location: string): Needs {
  const needs = interpret("").needs;
  const add = (key: keyof Needs, value: string) => { const list = needs[key]; if (Array.isArray(list)) list.push(value); };
  for (const label of picked) {
    const group = findTrait(label)?.group;
    if (group === "language") add("languages", label);
    if (group === "focus") add("specialties", label);
    if (group === "approach") add("modalities", label);
    if (["Man", "Woman", "Nonbinary"].includes(label)) add("gender", label);
    if (label === "In person") add("formats", label);
    if (label === "Evenings" || label === "Weekends") add("availability", label);
    if (label === "Sees teens") add("ages", "Teens");
    if (label === "Sees kids") add("ages", "Children");
  }
  return { ...needs, location };
}

export function NetworkExplorer({ onContinue, onDescribe }: { onContinue: (needs: Needs) => void; onDescribe: () => void }) {
  const [center, setCenter] = useState("Park Slope");
  const [radius, setRadius] = useState(5);
  const coverage = useCoverage();
  const [language, setLanguage] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const insurer = coverage?.insurer ?? "";
  const [picked, setPicked] = useState<string[]>([]);
  const [hover, setHover] = useState(false);
  const result = useMemo(() => explore(center, radius, insurer, picked), [center, radius, insurer, picked]);
  const share = result.nearby.length ? result.remaining.length / result.nearby.length : 0;
  const circumference = 2 * Math.PI * 88;

  const remove = (label: string) => setPicked((prior) => prior.filter((item) => item !== label));
  function add(label: string) {
    const tile = tileOf(label);
    setPicked((prior) => {
      const index = prior.findIndex((item) => tileOf(item) === tile);
      return index < 0 ? [...prior, label] : prior.map((item, at) => at === index ? label : item);
    });
    setOpen(null);
  }
  function chooseTile(id: string) {
    const tile = traitGroups.find((item) => item.id === id);
    if (!tile) return;
    if (tile.traits.length === 1) { const label = tile.traits[0].label; if (picked.includes(label)) remove(label); else add(label); }
    else { setOpen(open === id ? null : id); setLanguage(""); }
  }
  function drop(event: DragEvent) { event.preventDefault(); setHover(false); chooseTile(event.dataTransfer.getData("text/plain")); }
  const chosen = (id: string) => picked.find((item) => tileOf(item)?.id === id);
  const openTile = traitGroups.find((tile) => tile.id === open);
  const visibleTraits = openTile?.id === "language"
    ? language.trim() ? openTile.traits.filter(({label}) => label.toLowerCase().includes(language.trim().toLowerCase())) : openTile.traits.slice(0,3)
    : openTile?.traits;

  return <section className="explorer">
    <header className="explorer-head">
      <span className="benefit-eyebrow">NETWORK EXPLORER</span>
      <h1 tabIndex={-1}>How many therapists <em>really</em> fit?</h1>
      <p>Drop what matters onto the dial. Watch your options shrink, and see how many are in your network.</p>
    </header>

    <div className="explorer-controls">
      <label>Near<select value={center} onChange={(event) => setCenter(event.target.value)}>{locations.map((place) => <option key={place.name}>{place.name}</option>)}</select></label>
      <label className="explorer-radius">Within <strong>{radius} mi</strong><input type="range" min={1} max={12} value={radius} onChange={(event) => setRadius(Number(event.target.value))}/></label>
    </div>

    <div className="explorer-stage">
      <div className="explorer-tray" aria-label="Therapist attributes">
        <p className="tray-hint">Tap or drag a tile onto the dial</p>
        <div className="tile-grid">{traitGroups.map((tile) => {
          const value = chosen(tile.id);
          const Icon = icons[tile.id as keyof typeof icons];
          return <button key={tile.id} type="button" draggable className="tile tone-violet" aria-pressed={Boolean(value)} aria-expanded={tile.traits.length > 1 ? open === tile.id : undefined}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", tile.id)} onClick={() => chooseTile(tile.id)}>
            <Icon size={21} aria-hidden="true"/>
            <span className="tile-name">{tile.traits.length > 1 && value ? value : tile.name}</span>
            {value && <Check className="tile-check" size={13} aria-hidden="true"/>}
          </button>;
        })}</div>
        {openTile && <div className="tile-picker tone-violet" role="group" aria-label={`Choose ${openTile.name}`}>
          <span>Pick one</span>
          {openTile.id === "language" && <input type="search" value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Search languages" placeholder="Search more languages"/>}
          <div>{visibleTraits?.map((trait) => <button key={trait.label} type="button" aria-pressed={picked.includes(trait.label)} onClick={() => picked.includes(trait.label) ? (remove(trait.label), setOpen(null)) : add(trait.label)}>{trait.label}</button>)}</div>
          {!visibleTraits?.length && <small>No matching languages in this directory.</small>}
        </div>}
        <button type="button" className="example" onClick={() => setPicked(leo)}><Sparkles size={13}/> Try Leo: ADHD, in person, man, Mandarin</button>
      </div>

      <div className={`explorer-dial${hover ? " is-hover" : ""}`} onDragOver={(event) => { event.preventDefault(); setHover(true); }} onDragLeave={() => setHover(false)} onDrop={drop}>
        <svg viewBox="0 0 200 200" key={picked.length} className="dial-spin" aria-hidden="true">
          <circle cx="100" cy="100" r="88" className="dial-track"/>
          {Array.from({ length: 48 }, (_, index) => <line key={index} x1="100" y1="6" x2="100" y2={index % 4 ? 10 : 14} transform={`rotate(${index * 7.5} 100 100)`} className="dial-tick"/>)}
          <circle cx="100" cy="100" r="88" className="dial-fill" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - share)} transform="rotate(-90 100 100)"/>
        </svg>
        <div className="dial-readout" aria-live="polite">
          <strong>{result.remaining.length}</strong>
          <span>of {result.nearby.length} nearby fit</span>
          <em>{result.network} in network</em>
          <em className="out-count">{result.outOfNetwork} out of network</em>
        </div>
        <small>{picked.length ? "Drop more to narrow it down" : "Drag an attribute here"}</small>
      </div>

      <div className="explorer-side">
        <ExplorerMap center={result.place} radius={radius} pins={result.pins}/>
        <div className="map-key"><span className="key-network">In network</span><span className="key-out">Out of network</span><span className="key-off">Filtered out</span></div>
        <p className="map-fee-note">Estimated session fees before insurance</p>
      </div>
    </div>

    <div className="explorer-funnel">
      <ol>{result.steps.map((step, index) => <li key={step.label} className="tone-violet">
        <div className="funnel-bar"><span style={{ width: `${result.nearby.length ? Math.max(step.total / result.nearby.length * 100, 2) : 0}%` }}/><b style={{ width: `${result.nearby.length ? step.network / result.nearby.length * 100 : 0}%` }}/></div>
        <span className="funnel-label">{index ? <button type="button" onClick={() => remove(step.label)} aria-label={`Remove ${step.label}`}>{step.label} <X size={11}/></button> : step.label}</span>
        <span className="funnel-count">{step.total} <small>· {step.network} in network</small></span>
      </li>)}</ol>
      <div className="explorer-actions">
        {picked.length > 0 && <button type="button" className="button secondary" onClick={() => setPicked([])}><RotateCcw size={15}/> Start over</button>}
        <button type="button" className="subtle" onClick={onDescribe}>Describe in your own words</button>
        <button type="button" className="button primary" onClick={() => onContinue(needsFrom(picked, center))}>{result.remaining.length ? "See my matches" : "See closest matches"} <ArrowRight size={16}/></button>
      </div>
      <p className="explorer-note">Sample data. Therapists, traits and networks are fictional and shown for demonstration.</p>
    </div>
  </section>;
}
