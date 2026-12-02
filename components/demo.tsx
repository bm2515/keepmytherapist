"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, FolderOpen, HeartHandshake } from "lucide-react";
import { CaseExplanation, PacketReview } from "./case-flow";
import { MatchResults } from "./match-results";
import { CasesDashboard, CaseWorkspace } from "./patient-portal";
import { DescribeSearch, ReviewSearch } from "./search-form";
import { buildPacket } from "../lib/case";
import { interpret, mergePreferences } from "../lib/interpret";
import { networkGap, rankProviders } from "../lib/match";
import { emptyPlan, providers, type Needs, type Plan } from "../lib/model";
import { createCase, dateOnly } from "../lib/portal";
import { updatePatientCases, usePatientCases } from "../lib/portal-store";

type Screen = "describe" | "review" | "results" | "case" | "packet" | "portal";
type Filter = "all" | "network" | "oon";
type Draft = { providerId: string; caseId:string; parts: ReturnType<typeof buildPacket>; section: number; reviewed: number[] };
type Evidence = Parameters<typeof CaseExplanation>[0]["checked"];

const backLinks = {
  review:["describe","Edit description"],
  results:["review","Edit search"],
  case:["results","Back to matches"],
  packet:["case","Back to case"],
} as const;
const steps = ["Your needs","Matches","Your case","Draft"];
const stepIndex = {review:0,results:1,case:2,packet:3};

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
  const [caseId,setCaseId] = useState<string|null>(null);
  const cases = usePatientCases();
  const activeCase = cases.find((item) => item.id===caseId);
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

  function applyDescription(text:string,preset=false) {
    if (preset || text!==parsedDescription) {
      const parsed = interpret(text);
      setNeeds(preset ? parsed.needs : mergePreferences(needs,parsed.needs));
      setPlan({...(preset ? emptyPlan : plan),...parsed.plan});
      setParsedDescription(text);
      clearCase();
    }
    setDescription(text);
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
      setDraft({providerId:active.provider.id,caseId:crypto.randomUUID(),parts:buildPacket(active,needs,plan),reviewed:[],section:0});
    }
    go("packet");
  }

  function saveCase() {
    if (!draft || !active) return;
    updatePatientCases((prior) => {
      const saved = prior.find((item) => item.id===draft.caseId);
      if (saved) return prior.map((item) => {
        if (item!==saved || item.status!=="draft") return item;
        const reviewed = [...new Set([...draft.reviewed,...item.reviewed.filter((index) => item.documents[index]?.content===draft.parts[index]?.content)])];
        return {...item,documents:draft.parts,reviewed};
      });
      return [createCase(draft.caseId,active.provider.name,plan,draft.parts,draft.reviewed,dateOnly(new Date())),...prior];
    });
    setCaseId(draft.caseId);
    go("portal");
  }
  const searchStep = screen!=="describe" && screen!=="portal" ? screen : null;
  const current = searchStep ? stepIndex[searchStep] : 0;
  return <div className="app-shell">
    <header className="topbar no-print"><div className="wide topbar-inner">
      <button className="brand" type="button" onClick={() => go("describe")}><span className="brand-icon"><HeartHandshake size={18}/></span>Keep My Therapist</button>
      <button type="button" className="my-cases-link" onClick={() => {setCaseId(null);go("portal");}}><FolderOpen size={16}/> My cases</button>
    </div></header>
    {searchStep && <nav className="stage-nav wide no-print" aria-label="Progress">
      <button className="subtle back" type="button" onClick={() => go(backLinks[searchStep][0])}><ArrowLeft size={16}/>{backLinks[searchStep][1]}</button>
      <ol>{steps.map((label,index) => <li key={label} aria-current={current===index ? "step" : undefined} className={current>index ? "completed" : ""}>
        <span className="stage-number">{current>index ? <Check size={13} aria-label="Complete"/> : index+1}</span><span>{label}</span>
      </li>)}</ol>
    </nav>}
    <main ref={main}>
      {screen==="describe" && <DescribeSearch description={description} needs={needs} setNeeds={(value) => {setNeeds(value);clearCase();}} setDescription={setDescription}
        onApply={() => applyDescription(description)} onContinue={() => {applyDescription(description);go("review");}}
        onPreset={(text) => {applyDescription(text,true);go("review");}}/>}
      {screen==="review" && <ReviewSearch needs={needs} plan={plan} setNeeds={(value) => {setNeeds(value);clearCase();}} setPlan={(value) => {setPlan(value);clearCase();setError("");}} error={error} onSubmit={search}/>}
      {screen==="results" && <MatchResults matches={matches} active={active} needs={needs} plan={plan} filter={filter}
        onFilter={(value) => {setFilter(value);setSelected("");}} onSelect={select} onCase={openCase}/>}
      {screen==="case" && active && <CaseExplanation match={active} gap={gap} needs={needs} plan={plan} checked={checked}
        onCheck={(task) => setChecked((prior) => prior.includes(task) ? prior.filter((item) => item!==task) : [...prior,task])} onDraft={openDraft}/>}
      {screen==="packet" && draft && <PacketReview packet={draft.parts} section={draft.section} reviewed={draft.reviewed} onSave={saveCase}
        onSection={(section) => setDraft((prior) => prior ? {...prior,section} : prior)}
        onReview={() => setDraft((prior) => prior ? {...prior,reviewed:[...new Set([...prior.reviewed,prior.section])]} : prior)}
        onChange={(section,content) => setDraft((prior) => prior ? {...prior,reviewed:prior.reviewed.filter((item) => item!==section),parts:prior.parts.map((part,index) => index===section ? {...part,content} : part)} : prior)}/>}
      {screen==="portal" && (activeCase ? <CaseWorkspace key={activeCase.id} item={activeCase} onBack={() => setCaseId(null)}
        onUpdate={(item) => updatePatientCases((prior) => prior.map((saved) => saved.id===item.id ? item : saved))}/>
        : <CasesDashboard cases={cases} onOpen={setCaseId} onNew={() => go("describe")}/>)}
    </main>
    <footer className="wide footer no-print"><span>Keep My Therapist</span><span>Demo only. Providers, openings, network status and prices are fictional.</span></footer>
  </div>;
}
