"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, CreditCard, FolderOpen, HeartHandshake, Search, UserRound } from "lucide-react";
import { Landing, Walkthrough, type PatientStep } from "./benefitflow";
import { BenefitsEligibility, CoverageCapture, InsuranceAdded } from "./coverage-card";
import { BenefitsCalculator } from "./benefits-calculator";
import { CaseExplanation, PacketReview } from "./case-flow";
import { MatchResults } from "./match-results";
import { NetworkExplorer } from "./network-explorer";
import { CasesDashboard, CaseWorkspace, PatientQuestions, PatientUpdates, RequestSend } from "./patient-portal";
import { buildPacket } from "../lib/case";
import { interpret } from "../lib/interpret";
import { networkGap, rankProviders } from "../lib/match";
import { emptyPlan, providers, type Needs, type Plan } from "../lib/model";
import { compose, createCase, dateOnly, sendMessage } from "../lib/portal";
import { lookupMember, planOf, sampleCards, saveCoverage, useCoverage } from "../lib/coverage";
import { updatePatientCases, usePatientCases } from "../lib/portal-store";
import { RecordsStep } from "./medical-records";
import { OutreachProgress } from "./outreach";
import { ScaInsights } from "./sca-insights";
import { outreachContacts, outreachDocument, runOutreach, type OutreachRun } from "../lib/outreach";
import { evidenceNeeds, sampleRecords, type MedicalRecords } from "../lib/records";
import { findTrait } from "../lib/explore";
import type { Provider } from "../lib/model";

type Screen = "home" | PatientStep | "portal" | "explore" | "signin" | "insurance" | "benefits" | "records" | "outreach" | "insights";
type Filter = "all" | "network" | "oon";
type Draft = { providerId: string; caseId:string; parts: ReturnType<typeof buildPacket>; section: number; reviewed: number[] };
type Evidence = Parameters<typeof CaseExplanation>[0]["checked"];

const backLinks:Record<PatientStep,Screen> = {results:"explore",case:"results",packet:"case",send:"packet",updates:"portal",questions:"updates"};
const sampleCaseId = "demo-tracker";
const demoCoverage = lookupMember(sampleCards[0].memberId)!;

function readLinkedView(): Screen {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view==="workspace" || view==="tracker") return "portal";
  if (view==="explorer") return "explore";
  return view==="insights" ? "insights" : "home";
}
const subscribeToLinkedView = () => () => {};

function makeSampleCase() {
  const day = dateOnly(new Date());
  const draft = createCase(sampleCaseId,sampleRecords.therapistName,planOf(demoCoverage),[
    {title:"Request letter",content:"Please review this sample request to continue in-person ADHD care with my current therapist at in-network cost sharing."},
    {title:"Clinical need",content:sampleRecords.summary},
  ],[0,1],day);
  return sendMessage(draft,compose(draft,"request"),day);
}

export default function Demo() {
  const linkedView = useSyncExternalStore<Screen>(subscribeToLinkedView,readLinkedView,() => "home");
  const [selectedScreen,setScreen] = useState<Screen|null>(null);
  const screen = selectedScreen ?? linkedView;
  const [patientStep,setPatientStep] = useState<PatientStep|null>(null);
  const [signedIn,setSignedIn] = useState(false);
  const [recordsReviewed,setRecordsReviewed] = useState(false);
  const [records,setRecords] = useState<MedicalRecords|null>(null);
  const [outreach,setOutreach] = useState<OutreachRun|null>(null);
  const [outreachDone,setOutreachDone] = useState(false);
  const [nearby,setNearby] = useState<Provider[]>([]);
  const [needs,setNeeds] = useState<Needs>(() => interpret("").needs);
  const coverage = useCoverage();
  useEffect(() => {
    if (selectedScreen===null && linkedView==="explore" && !coverage) saveCoverage(demoCoverage);
  },[coverage,linkedView,selectedScreen]);
  const plan = useMemo<Plan>(() => coverage ? planOf(coverage) : emptyPlan,[coverage]);
  const [filter,setFilter] = useState<Filter>("all");
  const [selected,setSelected] = useState("");
  const [explorerMatchIds,setExplorerMatchIds] = useState<Set<string>|null>(null);
  const [checked,setChecked] = useState<Evidence>([]);
  const [draft,setDraft] = useState<Draft|null>(null);
  const [selectedCaseId,setCaseId] = useState<string|null>();
  const caseId = selectedCaseId===undefined ? linkedView==="portal" ? sampleCaseId : null : selectedCaseId;
  const savedCases = usePatientCases();
  const sampleCase = useMemo(() => linkedView==="portal" ? makeSampleCase() : null,[linkedView]);
  const cases = sampleCase && !savedCases.some((item) => item.id===sampleCaseId) ? [...savedCases,sampleCase] : savedCases;
  const activeCase = cases.find((item) => item.id===caseId);
  const main = useRef<HTMLElement>(null);
  const previousScreen = useRef(screen);

  useEffect(() => {
    if (previousScreen.current===screen) return;
    previousScreen.current = screen;
    window.scrollTo({top:0,behavior:"instant"});
    main.current?.querySelector<HTMLHeadingElement>("h1:not([hidden] h1)")?.focus({preventScroll:true});
  },[screen]);

  const ranked = useMemo(() => plan.insurer && plan.type ? rankProviders(providers,needs,plan) : [],[needs,plan]);
  const matches = useMemo(() => ranked.filter((match) =>
    (!explorerMatchIds || explorerMatchIds.has(match.provider.id)) &&
    (filter==="all" || (filter==="network" ? match.inNetwork : !match.inNetwork))
  ).slice(0,24),[filter,ranked,explorerMatchIds]);
  const directMatch = filter==="all" && selected ? ranked.find(({provider}) => provider.id===selected) : undefined;
  const shownMatches = directMatch && !matches.includes(directMatch) ? [directMatch,...matches.slice(0,23)] : matches;
  const active = shownMatches.find((match) => match.provider.id===selected) ?? shownMatches[0];
  const documentedNeeds = useMemo(() => evidenceNeeds(needs,records),[needs,records]);
  const gap = useMemo(() => networkGap(ranked,documentedNeeds,plan),[ranked,documentedNeeds,plan]);

  function go(next:Screen) {
    if (next in backLinks) setPatientStep(next as PatientStep);
    setScreen(next);
  }
  function findCare() {
    go(!signedIn ? "signin" : !coverage ? "insurance" : recordsReviewed ? "explore" : "benefits");
  }
  function changeInsurance() {
    clearCase();
    setRecordsReviewed(false);
    setRecords(null);setOutreach(null);setOutreachDone(false);
    setPatientStep(null);
    go("insurance");
  }
  function openWorkspace() {
    setCaseId(null);
    go("portal");
  }
  function updateCase(item:NonNullable<typeof activeCase>) {
    updatePatientCases((prior) => prior.some((saved) => saved.id===item.id)
      ? prior.map((saved) => saved.id===item.id ? item : saved)
      : item.id===sampleCaseId ? [...prior,item] : prior);
  }
  function clearCase() { setDraft(null);setChecked([]); }

  const select = useCallback((id:string) => setSelected(id),[]);

  function openCase() {
    if (!active || active.inNetwork) return;
    if (draft && draft.providerId!==active.provider.id) clearCase();
    go("case");
  }
  function openDraft() {
    if (!active) return;
    if (draft?.providerId!==active.provider.id) {
      const suitable = records?.documented.includes("In person") ? nearby.filter((provider) => records.documented.every((label) => findTrait(label)?.test(provider))) : [];
      const onlyNearby = suitable.length===1 && suitable[0].id===active.provider.id;
      setDraft({providerId:active.provider.id,caseId:crypto.randomUUID(),parts:buildPacket(active,needs,plan,records,onlyNearby,outreachDone&&outreach ? outreachDocument(outreach) : undefined),reviewed:[],section:0});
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
      const run = outreachDone ? outreach : null;
      const item = createCase(draft.caseId,active.provider.name,plan,draft.parts,draft.reviewed,run?.end ?? dateOnly(new Date()));
      return [{...item,careRequested:run?.start ?? item.careRequested,location:needs.location,mandarin:needs.languages.includes("Mandarin")||Boolean(records?.familyContext),
        outreachProviderIds:run?.contacts.map(({id}) => id)},...prior];
    });
    setCaseId(draft.caseId);
    const saved = cases.find((item) => item.id===draft.caseId);
    go(!saved || saved.status==="draft" ? "send" : "updates");
  }
  const walkthrough = screen in backLinks ? screen as PatientStep : null;
  function back() {
    if (walkthrough) go(backLinks[walkthrough]);
  }
  return <div className="app-shell">
    <header className="topbar no-print"><div className="wide topbar-inner">
      <button className="brand" type="button" onClick={() => go("home")}><span className="brand-icon"><HeartHandshake size={15}/></span><span>Keep My Therapist</span></button>
      {screen==="home" ? <nav className="benefit-toggle" aria-label="Demo views"><button type="button" onClick={() => go("insights")}>SCA Insights</button><button type="button" className="button primary benefit-start" onClick={findCare}>Get started</button></nav>
        : <nav className="benefit-toggle" aria-label="Demo views">
          {coverage && !["insurance","signin","benefits"].includes(screen) && <InsuranceAdded onClick={() => go("benefits")}/>}
          <button type="button" aria-current={walkthrough ? "page" : undefined} onClick={() => patientStep && (coverage || patientStep==="updates") ? go(patientStep) : findCare()}>Patient</button>
          <button type="button" aria-current={screen==="explore" ? "page" : undefined} onClick={findCare}>Explorer</button>
          <button type="button" aria-current={screen==="portal" ? "page" : undefined} onClick={() => go("portal")}>Workspace</button>
          <button type="button" aria-current={screen==="insights" ? "page" : undefined} onClick={() => go("insights")}>SCA Insights</button>
        </nav>}
    </div></header>
    <main ref={main}>
      {screen==="home" && <Landing onPatient={findCare} onWorkspace={openWorkspace}/>}
      {screen==="insights" && <ScaInsights/>}
      {screen==="signin" && <section className="onboarding"><div className="page-heading"><span className="benefit-kicker">DEMO SIGN-IN</span><h1 tabIndex={-1}>Welcome, Leo</h1><p>Continue with the sample patient profile. No account needed.</p></div>
        <button type="button" className="button primary" onClick={() => {setSignedIn(true);go(coverage ? "benefits" : "insurance");}}><UserRound size={16}/> Continue as Leo <ArrowRight size={16}/></button></section>}
      {screen==="insurance" && <section className="onboarding"><button type="button" className="subtle" onClick={() => go(coverage ? "benefits" : "signin")}><ArrowLeft size={15}/> Back</button>
        <div className="page-heading"><span className="benefit-kicker">YOUR COVERAGE</span><h1 tabIndex={-1}>{coverage ? "Change your insurance card" : "Add your insurance card"}</h1><p>Add it once, then use it to check benefits and find therapists.</p></div>
        <CoverageCapture onDone={() => {setSignedIn(true);go("benefits");}}/></section>}
      {screen==="benefits" && coverage && <BenefitsEligibility coverage={coverage} onChange={changeInsurance} onContinue={() => {setSignedIn(true);go("records");}}/>}
      {screen==="records" && <RecordsStep onBack={() => go("benefits")} onContinue={(useRecords) => {setRecords(useRecords ? sampleRecords : null);setRecordsReviewed(true);go("explore");}}/>}
      {["explore","outreach","results","case","packet","send"].includes(screen) && coverage && <div hidden={screen!=="explore"}><NetworkExplorer records={records} initialPicked={records?.documented} contacted={outreachDone ? outreach?.contacts.length ?? 0 : 0}
        canKeepTherapist={Boolean(records && providers.find(({id}) => id===records.therapistId)?.insurers.every((insurer) => insurer!==coverage.insurer))}
        onContinue={(value,ids,area,id) => {setNeeds(value);setNearby(area);clearCase();setFilter("all");setExplorerMatchIds(ids.length ? new Set(ids) : null);setSelected(id ?? "");go("results");}}
        onOutreach={(location,preferred,mandarin) => {
          if (!outreach) setOutreach(runOutreach(outreachContacts(plan.insurer,location,preferred,[],records?.documented),dateOnly(new Date()),mandarin));
          go("outreach");
        }}/></div>}
      {screen==="outreach" && outreach && <section className="onboarding">
        <button type="button" className="subtle" onClick={() => go("explore")}>Back to therapist search</button>
        <div className="page-heading"><span className="benefit-kicker">NETWORK OUTREACH</span><h1 tabIndex={-1}>Reach out for me</h1>
          <p>We simulate contacting up to five in-network offices, starting with your closest matches. No calls or emails are actually sent.</p></div>
        {outreach.contacts.length ? <OutreachProgress run={outreach} complete={outreachDone} onDone={() => {setOutreachDone(true);clearCase();go("explore");}}/> :
          <p>No in-network offices are listed for this sample plan.</p>}
      </section>}
      {walkthrough && <Walkthrough step={walkthrough} onBack={back}>
      {screen==="results" && <MatchResults matches={shownMatches} active={active} needs={needs} plan={plan} filter={filter}
        calculator={coverage && active && <BenefitsCalculator key={active.provider.id} coverage={coverage} initialRate={active.provider.fee}/>}
        onFilter={(value) => {setFilter(value);setSelected("");}} onSelect={select} onCase={openCase}/>}
      {screen==="case" && active && <CaseExplanation match={active} gap={gap} needs={needs} gapNeeds={documentedNeeds} plan={plan} records={records}
        outreachSummary={outreachDone && outreach ? `${outreach.contacts.length} sample offices checked over 10 business days.` : undefined} checked={checked}
        onCheck={(task) => setChecked((prior) => prior.includes(task) ? prior.filter((item) => item!==task) : [...prior,task])} onDraft={openDraft}/>}
      {screen==="packet" && draft && <PacketReview packet={draft.parts} section={draft.section} reviewed={draft.reviewed} onSave={saveCase}
        onSection={(section) => setDraft((prior) => prior ? {...prior,section} : prior)}
        onReview={() => setDraft((prior) => prior ? {...prior,reviewed:[...new Set([...prior.reviewed,prior.section])]} : prior)}
        onChange={(section,content) => setDraft((prior) => prior ? {...prior,reviewed:prior.reviewed.filter((item) => item!==section),parts:prior.parts.map((part,index) => index===section ? {...part,content} : part)} : prior)}/>}
      {screen==="send" && activeCase && <RequestSend key={activeCase.id} item={activeCase} onSent={(item) => {updateCase(item);go("updates");}}/>}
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
