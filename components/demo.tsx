"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, HeartHandshake } from "lucide-react";
import { CaseExplanation, PacketReview } from "./case-flow";
import { MatchResults } from "./match-results";
import { DescribeSearch, ReviewSearch } from "./search-form";
import { buildPacket } from "../lib/case";
import { interpret } from "../lib/interpret";
import { networkGap, rankProviders } from "../lib/match";
import { emptyPlan, providers, type Needs, type Plan } from "../lib/model";

type Screen = "describe" | "review" | "results" | "case" | "packet";
type Filter = "all" | "network" | "oon";
type Draft = { providerId: string; parts: ReturnType<typeof buildPacket>; section: number; reviewed: number[] };
type Evidence = Parameters<typeof CaseExplanation>[0]["checked"];

const backLinks = {
  review:["describe","Edit description"],
  results:["review","Edit search"],
  case:["results","Back to matches"],
  packet:["case","Back to case"],
} as const;
const steps = ["Your needs","Matches","Your case","Draft"];
const stepIndex: Record<Screen,number> = {describe:0,review:0,results:1,case:2,packet:3};

export default function Demo() {
  const [screen,setScreen] = useState<Screen>("describe");
  const [description,setDescription] = useState("");
  const [parsedDescription,setParsedDescription] = useState<string|null>(null);
  const [needs,setNeeds] = useState<Needs>(() => interpret("").needs);
  const [plan,setPlan] = useState<Plan>(emptyPlan);
  const [filter,setFilter] = useState<Filter>("all");
  const [selected,setSelected] = useState("");
  const [checked,setChecked] = useState<Evidence>([]);
  const [draft,setDraft] = useState<Draft|null>(null);
  const [error,setError] = useState("");
  const main = useRef<HTMLElement>(null);
  const previousScreen = useRef(screen);

  useEffect(() => {
    if (previousScreen.current===screen) return;
    previousScreen.current = screen;
    window.scrollTo({top:0,behavior:"instant"});
    main.current?.querySelector("h1")?.focus({preventScroll:true});
  },[screen]);

  const ranked = useMemo(() => plan.insurer && plan.type ? rankProviders(providers,needs,plan) : [],[needs,plan]);
  const matches = useMemo(() => ranked.filter((match) =>
    filter==="all" || (filter==="network" ? match.inNetwork : !match.inNetwork)
  ).slice(0,24),[filter,ranked]);
  const active = matches.find((match) => match.provider.id===selected) ?? matches[0];
  const gap = useMemo(() => networkGap(ranked,needs,plan),[ranked,needs,plan]);

  function go(next:Screen) { setError("");setScreen(next); }
  function clearCase() { setDraft(null);setChecked([]); }

  function parseAndReview(text:string,preset=false) {
    if (preset || text!==parsedDescription) {
      const parsed = interpret(text);
      setNeeds(parsed.needs);
      setPlan({...(preset ? emptyPlan : plan),...parsed.plan});
      setParsedDescription(text);
      clearCase();
    }
    setDescription(text);
    go("review");
  }
  function search(event:FormEvent) {
    event.preventDefault();
    if (!plan.insurer || !plan.type) {setError("Choose an insurance company and plan type to see your matches.");return;}
    setFilter("all");
    setSelected("");
    go("results");
  }
  const select = useCallback((id:string) => setSelected(id),[]);

  function openCase() {
    if (!active || active.inNetwork) return;
    if (draft && draft.providerId!==active.provider.id) clearCase();
    go("case");
  }
  function openDraft() {
    if (!active) return;
    if (draft?.providerId!==active.provider.id) {
      setDraft({providerId:active.provider.id,parts:buildPacket(active,needs,plan),reviewed:[],section:0});
    }
    go("packet");
  }

  const current = stepIndex[screen];
  return <div className="app-shell">
    <header className="topbar no-print"><div className="wide topbar-inner">
      <button className="brand" type="button" onClick={() => go("describe")}><span className="brand-icon"><HeartHandshake size={18}/></span>Keep My Therapist</button>
      <span className="demo-label">NYC demo</span>
    </div></header>
    {screen!=="describe" && <nav className="stage-nav wide no-print" aria-label="Progress">
      <button className="subtle back" type="button" onClick={() => go(backLinks[screen][0])}><ArrowLeft size={16}/>{backLinks[screen][1]}</button>
      <ol>{steps.map((label,index) => <li key={label} aria-current={current===index ? "step" : undefined} className={current>index ? "completed" : ""}>
        <span className="stage-number">{current>index ? <Check size={13} aria-label="Complete"/> : index+1}</span><span>{label}</span>
      </li>)}</ol>
    </nav>}
    <main ref={main}>
      {screen==="describe" && <DescribeSearch description={description} setDescription={setDescription} onContinue={() => parseAndReview(description)} onPreset={(text) => parseAndReview(text,true)}/>}
      {screen==="review" && <ReviewSearch needs={needs} plan={plan} setNeeds={(value) => {setNeeds(value);clearCase();}} setPlan={(value) => {setPlan(value);clearCase();setError("");}} error={error} onSubmit={search}/>}
      {screen==="results" && <MatchResults matches={matches} active={active} needs={needs} plan={plan} filter={filter}
        onFilter={(value) => {setFilter(value);setSelected("");}} onSelect={select} onCase={openCase}/>}
      {screen==="case" && active && <CaseExplanation match={active} gap={gap} needs={needs} plan={plan} checked={checked}
        onCheck={(task) => setChecked((prior) => prior.includes(task) ? prior.filter((item) => item!==task) : [...prior,task])} onDraft={openDraft}/>}
      {screen==="packet" && draft && <PacketReview packet={draft.parts} section={draft.section} reviewed={draft.reviewed}
        onSection={(section) => setDraft((prior) => prior ? {...prior,section} : prior)}
        onReview={() => setDraft((prior) => prior ? {...prior,reviewed:[...new Set([...prior.reviewed,prior.section])]} : prior)}
        onChange={(section,content) => setDraft((prior) => prior ? {...prior,reviewed:prior.reviewed.filter((item) => item!==section),parts:prior.parts.map((part,index) => index===section ? {...part,content} : part)} : prior)}/>}
    </main>
    <footer className="wide footer no-print"><span>Keep My Therapist</span><span>Demo only. Providers, openings, network status and prices are fictional.</span></footer>
  </div>;
}
