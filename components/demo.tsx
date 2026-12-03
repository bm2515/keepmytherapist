"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CreditCard, FolderOpen, HeartHandshake, Search, UserRound } from "lucide-react";
import { Landing, Walkthrough, type PatientStep } from "./benefitflow";
import { BenefitsEligibility, CoverageCapture, InsuranceAdded } from "./coverage-card";
import { CaseExplanation, PacketReview } from "./case-flow";
import { MatchResults } from "./match-results";
import { NetworkExplorer } from "./network-explorer";
import { CasesDashboard, CaseWorkspace, PatientQuestions, PatientUpdates } from "./patient-portal";
import { DescribeSearch, ReviewSearch } from "./search-form";
import { buildPacket } from "../lib/case";
import { interpret, mergePreferences } from "../lib/interpret";
import { networkGap, rankProviders } from "../lib/match";
import { emptyPlan, providers, type Needs, type Plan } from "../lib/model";
import { createCase, dateOnly } from "../lib/portal";
import { planOf, useCoverage } from "../lib/coverage";
import { updatePatientCases, usePatientCases } from "../lib/portal-store";

type Screen = "home" | PatientStep | "portal" | "explore" | "signin" | "insurance" | "benefits";
type Filter = "all" | "network" | "oon";
type Draft = { providerId: string; caseId:string; parts: ReturnType<typeof buildPacket>; section: number; reviewed: number[] };
type Evidence = Parameters<typeof CaseExplanation>[0]["checked"];

const backLinks:Record<PatientStep,Screen> = {describe:"explore",review:"describe",results:"explore",case:"results",packet:"case",updates:"packet",questions:"updates"};

export default function Demo() {
  const [screen,setScreen] = useState<Screen>("home");
  const [patientStep,setPatientStep] = useState<PatientStep|null>(null);
  const [signedIn,setSignedIn] = useState(false);
  const [matchBack,setMatchBack] = useState<"review"|"explore">("explore");
  const [description,setDescription] = useState("");
  const [parsedDescription,setParsedDescription] = useState<string|null>(null);
  const [needs,setNeeds] = useState<Needs>(() => interpret("").needs);
  const coverage = useCoverage();
  const plan = useMemo<Plan>(() => coverage ? planOf(coverage) : emptyPlan,[coverage]);
  const [filter,setFilter] = useState<Filter>("all");
  const [selected,setSelected] = useState("");
  const [explorerMatchIds,setExplorerMatchIds] = useState<Set<string>|null>(null);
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
    (!explorerMatchIds || explorerMatchIds.has(match.provider.id)) &&
    (filter==="all" || (filter==="network" ? match.inNetwork : !match.inNetwork))
  ).slice(0,24),[filter,ranked,explorerMatchIds]);
  const directMatch = filter==="all" && selected ? ranked.find(({provider}) => provider.id===selected) : undefined;
  const shownMatches = directMatch && !matches.includes(directMatch) ? [directMatch,...matches.slice(0,23)] : matches;
  const active = shownMatches.find((match) => match.provider.id===selected) ?? shownMatches[0];
  const gap = useMemo(() => networkGap(ranked,needs,plan),[ranked,needs,plan]);

  function go(next:Screen) {
    setError("");
    if (next in backLinks) setPatientStep(next as PatientStep);
    setScreen(next);
  }
  function findCare() {
    go(!signedIn ? "signin" : !coverage ? "insurance" : "explore");
  }
  function changeInsurance() {
    clearCase();
    setPatientStep(null);
    go("insurance");
  }
  function openWorkspace() {
    setCaseId(null);
    go("portal");
  }
  function updateCase(item:NonNullable<typeof activeCase>) {
    updatePatientCases((prior) => prior.map((saved) => saved.id===item.id ? item : saved));
  }
  function clearCase() { setDraft(null);setChecked([]); }

  function applyDescription(text:string,preset=false) {
    if (preset || text!==parsedDescription) {
      const parsed = interpret(text);
      setNeeds(preset ? parsed.needs : mergePreferences(needs,parsed.needs));
      setParsedDescription(text);
      clearCase();
    }
    setDescription(text);
  }
  function search(event:FormEvent) {
    event.preventDefault();
    if (!plan.insurer || !plan.type) {setError("Add your insurance card or member ID to see your matches.");return;}
    setFilter("all");
    setSelected("");
    setExplorerMatchIds(null);
    setMatchBack("review");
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
    go("updates");
  }
  const walkthrough = screen in backLinks ? screen as PatientStep : null;
  function back() {
    if (screen==="updates" && (!draft || draft.caseId!==activeCase?.id)) {openWorkspace();return;}
    if (screen==="results") {go(matchBack);return;}
    if (walkthrough) go(backLinks[walkthrough]);
  }
  return <div className="app-shell">
    <header className="topbar no-print"><div className="wide topbar-inner">
      <button className="brand" type="button" onClick={() => go("home")}><span className="brand-icon"><HeartHandshake size={15}/></span><span>Keep My Therapist</span></button>
      {screen==="home" ? <button type="button" className="button primary benefit-start" onClick={findCare}>Get started</button>
        : <nav className="benefit-toggle" aria-label="Demo views">
          {coverage && !["insurance","signin","benefits"].includes(screen) && <InsuranceAdded/>}
          <button type="button" aria-current={walkthrough ? "page" : undefined} onClick={() => patientStep && (coverage || patientStep==="updates") ? go(patientStep) : findCare()}>Patient</button>
          <button type="button" aria-current={screen==="explore" ? "page" : undefined} onClick={findCare}>Explorer</button>
          <button type="button" aria-current={screen==="portal" ? "page" : undefined} onClick={() => go("portal")}>Workspace</button>
        </nav>}
    </div></header>
    <main ref={main}>
      {screen==="home" && <Landing onPatient={findCare} onWorkspace={openWorkspace} onExplore={findCare}/>}
      {screen==="signin" && <section className="onboarding"><div className="page-heading"><span className="benefit-kicker">DEMO SIGN-IN</span><h1 tabIndex={-1}>Welcome, Leo</h1><p>Continue with the sample patient profile. No account needed.</p></div>
        <button type="button" className="button primary" onClick={() => {setSignedIn(true);go(coverage ? "explore" : "insurance");}}><UserRound size={16}/> Continue as Leo <ArrowRight size={16}/></button></section>}
      {screen==="insurance" && <section className="onboarding"><button type="button" className="subtle" onClick={() => go(coverage ? "benefits" : "signin")}><ArrowLeft size={15}/> Back</button>
        <div className="page-heading"><span className="benefit-kicker">YOUR COVERAGE</span><h1 tabIndex={-1}>{coverage ? "Change your insurance card" : "Add your insurance card"}</h1><p>Add it once, then use it to check benefits and find therapists.</p></div>
        <CoverageCapture onDone={() => {setSignedIn(true);go("benefits");}}/></section>}
      {screen==="benefits" && coverage && <BenefitsEligibility coverage={coverage} onChange={changeInsurance} onContinue={() => {setSignedIn(true);go("explore");}}/>}
      {screen==="explore" && coverage && <NetworkExplorer onDescribe={() => go("describe")} onContinue={(value,ids,id) => {setNeeds(value);clearCase();setFilter("all");setExplorerMatchIds(ids.length ? new Set(ids) : null);setSelected(id ?? "");setMatchBack("explore");go("results");}}/>}
      {walkthrough && <Walkthrough step={walkthrough} onBack={back}>
      {screen==="describe" && <DescribeSearch description={description} needs={needs} setNeeds={(value) => {setNeeds(value);clearCase();}} setDescription={setDescription}
        onApply={() => applyDescription(description)} onContinue={() => {applyDescription(description);go("review");}}
        onPreset={(text) => {applyDescription(text,true);go("review");}}/>}
      {screen==="review" && <ReviewSearch needs={needs} setNeeds={(value) => {setNeeds(value);clearCase();}} error={error} onSubmit={search}/>}
      {screen==="results" && <MatchResults matches={shownMatches} active={active} needs={needs} plan={plan} filter={filter}
        onFilter={(value) => {setFilter(value);setSelected("");}} onSelect={select} onCase={openCase}/>}
      {screen==="case" && active && <CaseExplanation match={active} gap={gap} needs={needs} plan={plan} checked={checked}
        onCheck={(task) => setChecked((prior) => prior.includes(task) ? prior.filter((item) => item!==task) : [...prior,task])} onDraft={openDraft}/>}
      {screen==="packet" && draft && <PacketReview packet={draft.parts} section={draft.section} reviewed={draft.reviewed} onSave={saveCase}
        onSection={(section) => setDraft((prior) => prior ? {...prior,section} : prior)}
        onReview={() => setDraft((prior) => prior ? {...prior,reviewed:[...new Set([...prior.reviewed,prior.section])]} : prior)}
        onChange={(section,content) => setDraft((prior) => prior ? {...prior,reviewed:prior.reviewed.filter((item) => item!==section),parts:prior.parts.map((part,index) => index===section ? {...part,content} : part)} : prior)}/>}
      {screen==="updates" && <PatientUpdates key={activeCase?.id} item={activeCase} cases={cases} onUpdate={updateCase} onOpen={setCaseId}
        onWorkspace={() => go("portal")} onQuestions={() => go("questions")}/>}
      {screen==="questions" && <PatientQuestions item={activeCase} match={active} plan={plan} onUpdates={() => go("updates")}/>}
      </Walkthrough>}
      {screen==="portal" && <div className="benefit-workspace">
        <aside className="workspace-nav no-print" aria-label="Workspace navigation">
          <span>WORKSPACE</span><button type="button" aria-current="page" onClick={openWorkspace}><FolderOpen size={16}/> Cases</button>
          <button type="button" onClick={findCare}><Search size={16}/> Find care</button>
          <button type="button" onClick={() => go(coverage ? "benefits" : "insurance")}><CreditCard size={16}/> Insurance settings</button>
          <button type="button" onClick={() => go("home")}><ArrowLeft size={16}/> Back to site</button>
          <small>Demo workspace</small>
        </aside>
        <div className="workspace-body">{activeCase ? <CaseWorkspace key={activeCase.id} item={activeCase} onBack={() => setCaseId(null)} onUpdate={updateCase}/>
        : <CasesDashboard cases={cases} onOpen={(id) => {setCaseId(id);setPatientStep("updates");}} onNew={findCare}/>}</div>
      </div>}
    </main>
    <footer className="wide footer no-print"><span>Keep My Therapist</span><span>Demo only. Providers, openings, network status and prices are fictional.</span></footer>
  </div>;
}
