"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, type DragEvent } from "react";
import { ArrowRight, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { explore, findTrait, traitGroups } from "../lib/explore";
import { insurers, locations, type Insurer, type Needs, type Plan } from "../lib/model";
import { interpret } from "../lib/interpret";

const ExplorerMap = dynamic(() => import("./explorer-map"), { ssr: false, loading: () => <div className="explorer-map"/> });
const toneOf = (label: string) => traitGroups.find((group) => group.id === findTrait(label)?.group)?.tone ?? "violet";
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

export function NetworkExplorer({ onContinue }: { onContinue: (needs: Needs, plan: Plan) => void }) {
  const [center, setCenter] = useState("Park Slope");
  const [radius, setRadius] = useState(5);
  const [insurer, setInsurer] = useState<Insurer>("aetna");
  const [picked, setPicked] = useState<string[]>([]);
  const [hover, setHover] = useState(false);
  const result = useMemo(() => explore(center, radius, insurer, picked), [center, radius, insurer, picked]);
  const share = result.nearby.length ? result.remaining.length / result.nearby.length : 0;
  const circumference = 2 * Math.PI * 88;

  const add = (label: string) => setPicked((prior) => prior.includes(label) ? prior : [...prior, label]);
  const remove = (label: string) => setPicked((prior) => prior.filter((item) => item !== label));
  function drop(event: DragEvent) { event.preventDefault(); setHover(false); const label = event.dataTransfer.getData("text/plain"); if (findTrait(label)) add(label); }

  return <section className="explorer">
    <header className="explorer-head">
      <span className="benefit-eyebrow">NETWORK EXPLORER · NO SIGN UP</span>
      <h1 tabIndex={-1}>How many therapists <em>really</em> fit?</h1>
      <p>Drop what matters onto the dial. Watch your options shrink, and see how many are in your network.</p>
    </header>

    <div className="explorer-controls">
      <label>Near<select value={center} onChange={(event) => setCenter(event.target.value)}>{locations.map((place) => <option key={place.name}>{place.name}</option>)}</select></label>
      <label className="explorer-radius">Within <strong>{radius} mi</strong><input type="range" min={1} max={12} value={radius} onChange={(event) => setRadius(Number(event.target.value))}/></label>
      <label>Insurance<select value={insurer} onChange={(event) => setInsurer(event.target.value as Insurer)}>{Object.entries(insurers).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
    </div>

    <div className="explorer-stage">
      <div className="explorer-tray" aria-label="Therapist attributes">
        {traitGroups.map((group) => <div key={group.id} className={`tray-group tone-${group.tone}`}>
          <p>{group.name}</p>
          <div>{group.traits.map((trait) => <button key={trait.label} type="button" draggable aria-pressed={picked.includes(trait.label)}
            onDragStart={(event) => event.dataTransfer.setData("text/plain", trait.label)}
            onClick={() => picked.includes(trait.label) ? remove(trait.label) : add(trait.label)}>
            {picked.includes(trait.label) ? <X size={12}/> : <Plus size={12}/>}{trait.label}</button>)}</div>
        </div>)}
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
          <em className={result.network ? "" : "is-zero"}>{result.network} in your network</em>
        </div>
        <small>{picked.length ? "Drop more to narrow it down" : "Drag an attribute here"}</small>
      </div>

      <div className="explorer-side">
        <ExplorerMap center={result.place} radius={radius} pins={result.pins}/>
        <div className="map-key"><span className="key-network">In network</span><span className="key-out">Out of network</span><span className="key-off">Filtered out</span></div>
      </div>
    </div>

    <div className="explorer-funnel">
      <ol>{result.steps.map((step, index) => <li key={step.label} className={index ? `tone-${toneOf(step.label)}` : ""}>
        <div className="funnel-bar"><span style={{ width: `${result.nearby.length ? Math.max(step.total / result.nearby.length * 100, 2) : 0}%` }}/><b style={{ width: `${result.nearby.length ? step.network / result.nearby.length * 100 : 0}%` }}/></div>
        <span className="funnel-label">{index ? <button type="button" onClick={() => remove(step.label)} aria-label={`Remove ${step.label}`}>+ {step.label} <X size={11}/></button> : step.label}</span>
        <span className="funnel-count">{step.total} <small>· {step.network} in network</small></span>
      </li>)}</ol>
      <div className="explorer-actions">
        {picked.length > 0 && <button type="button" className="button secondary" onClick={() => setPicked([])}><RotateCcw size={15}/> Start over</button>}
        <button type="button" className="button primary" disabled={!picked.length} onClick={() => onContinue(needsFrom(picked, center), { insurer, type: "PPO", funding: "fully-insured", state: "NY" })}>
          {result.network === 0 && picked.length ? "Your network can't match this. Build my case" : "See my matches"} <ArrowRight size={16}/></button>
      </div>
      <p className="explorer-note">Sample data. Therapists, traits and networks are fictional and shown for demonstration.</p>
    </div>
  </section>;
}
