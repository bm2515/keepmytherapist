"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Flame,
  Globe,
  HeartHandshake,
  Info,
  MapPin,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trophy,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  boroughs,
  emptyPlan,
  insurers,
  locations,
  presets,
  providers,
  type Insurer,
  type Kind,
  type Needs,
  type Plan,
  type PlanType,
} from "../lib/model";
import { interpret, kinds, options } from "../lib/interpret";
import { networkGap, rankProviders, type Match } from "../lib/match";
import { demoBenefits, estimateCosts } from "../lib/cost";
import { federal, stateRule, states } from "../lib/law";
import { assessCase, buildPacket } from "../lib/case";

const ProviderMap = dynamic(() => import("./provider-map"), {
  ssr: false,
  loading: () => (
    <div className="map-canvas flex items-center justify-center text-sm text-[var(--ink-muted)]">
      Loading NYC map...
    </div>
  ),
});

const money = (value: number) =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  });

type Step = "describe" | "results" | "case";
type Packet = ReturnType<typeof buildPacket>;
type BuilderTab =
  | "specialties"
  | "modalities"
  | "formatSchedule"
  | "languages"
  | "people"
  | "location";

const emptyNeeds: Needs = {
  specialties: [],
  modalities: [],
  languages: [],
  formats: [],
  availability: [],
  ages: [],
  gender: [],
  location: "",
  continuity: false,
};

const QUICK_STATES = ["NY", "CA", "NJ", "CT", "IL", "MA", "TX", "FL"];

const POWER_UPS = [
  {
    id: "calls",
    title: "Log 3 in-network calls",
    detail: "Record dates, names, and wait times showing no usable opening",
    points: 12,
  },
  {
    id: "clinical",
    title: "Therapist clinical note",
    detail: "Short letter explaining why this exact modality is medically needed",
    points: 10,
  },
  {
    id: "travel",
    title: "Document transit time",
    detail: "Screenshot commute time to the nearest participating options",
    points: 8,
  },
] as const;

const PLAN_TYPE_INFO: Record<PlanType, { tag: string; hint: string }> = {
  PPO: { tag: "Flexible", hint: "Often includes partial OON reimbursement" },
  EPO: { tag: "In-network only", hint: "No standard OON benefit; SCA is key" },
  HMO: { tag: "Managed network", hint: "Needs network exception for OON care" },
};

const FUNDING_INFO = [
  {
    id: "fully-insured" as const,
    label: "Fully insured",
    badge: "State law applies",
    hint: "Covered by NY 3-day access rules",
  },
  {
    id: "self-funded" as const,
    label: "Self-funded (ERISA)",
    badge: "Federal rules",
    hint: "Common at large employers",
  },
  {
    id: "unknown" as const,
    label: "Not sure yet",
    badge: "Check card",
    hint: "We will note this in your draft",
  },
];

function matchStatus(match: Match) {
  if (match.inNetwork && match.provider.openingDays !== null) {
    return {
      label: `In network · ${match.provider.openingDays}d wait`,
      tone: "emerald",
    };
  }
  if (match.inNetwork) {
    return { label: "In network · Full", tone: "slate" };
  }
  if (match.provider.openingDays === null) {
    return { label: "Out of network · Full", tone: "slate" };
  }
  return {
    label: `Out of network · ${match.provider.openingDays}d wait`,
    tone: "amber",
  };
}

function tierForScore(score: number) {
  if (score >= 85) return { label: "SCA Ready", color: "#0d7a5f", bg: "#e6f5ef" };
  if (score >= 70) return { label: "Strong Case", color: "#0d7a5f", bg: "#e6f5ef" };
  if (score >= 45) return { label: "Competitive", color: "#4f46e5", bg: "#eef2ff" };
  return { label: "Building", color: "#d97706", bg: "#fef3c7" };
}

function RadialGauge({
  score,
  baseScore,
  boostPoints,
}: {
  score: number;
  baseScore: number;
  boostPoints: number;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const tier = tierForScore(clamped);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#e8efeb"
            strokeWidth="12"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke={tier.color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="gauge-arc"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-3xl font-extrabold tracking-tight text-[var(--ink)]">
            {clamped}
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            out of 100
          </span>
        </div>
      </div>
      <span
        className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
        style={{ background: tier.bg, color: tier.color }}
      >
        <Trophy size={13} />
        {tier.label}
      </span>
      <span className="mt-1 text-[11px] text-[var(--ink-muted)]">
        Base {baseScore}
        {boostPoints > 0 ? ` + ${boostPoints} planned` : ""}
      </span>
    </div>
  );
}

export default function Demo() {
  const [step, setStep] = useState<Step>("describe");
  const [description, setDescription] = useState("");
  const [needs, setNeeds] = useState<Needs>(emptyNeeds);
  const [plan, setPlan] = useState<Plan>(emptyPlan);
  const [activeTab, setActiveTab] = useState<BuilderTab>("specialties");
  const [locationQuery, setLocationQuery] = useState("");
  const [stateSearchOpen, setStateSearchOpen] = useState(false);
  const [stateQuery, setStateQuery] = useState("");
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState<"all" | "network" | "oon">("all");
  const [boosts, setBoosts] = useState<string[]>([]);
  const [packet, setPacket] = useState<Packet>([]);
  const [activePacketIdx, setActivePacketIdx] = useState(0);
  const [reviewedParts, setReviewedParts] = useState<number[]>([]);
  const [copyStatus, setCopyStatus] = useState("");
  const [error, setError] = useState("");

  const ranked = useMemo(
    () => (plan.insurer && plan.type ? rankProviders(providers, needs, plan) : []),
    [needs, plan],
  );

  const shown = useMemo(() => {
    const list =
      filter === "network"
        ? ranked.filter((item) => item.inNetwork)
        : filter === "oon"
          ? ranked.filter((item) => !item.inNetwork)
          : ranked;
    return list.slice(0, 24);
  }, [filter, ranked]);

  const active = ranked.find((item) => item.provider.id === selected) ?? shown[0];
  const gap = useMemo(
    () => (plan.insurer && plan.type ? networkGap(ranked, needs, plan) : null),
    [needs, plan, ranked],
  );

  const select = useCallback((id: string) => setSelected(id), []);

  const totalSelectedPrefs = useMemo(
    () =>
      kinds.reduce((sum, kind) => sum + needs[kind].length, 0) +
      (needs.location ? 1 : 0) +
      (needs.continuity ? 1 : 0),
    [needs],
  );

  const readinessSteps = useMemo(() => {
    const hasCare =
      needs.specialties.length > 0 ||
      needs.modalities.length > 0 ||
      needs.languages.length > 0;
    const hasLogistics =
      needs.formats.length > 0 ||
      needs.location !== "" ||
      needs.availability.length > 0;
    const hasInsurer = plan.insurer !== "";
    const hasPlanType = plan.type !== "";
    const count = [hasCare, hasLogistics, hasInsurer, hasPlanType].filter(
      Boolean,
    ).length;
    return { hasCare, hasLogistics, hasInsurer, hasPlanType, count };
  }, [needs, plan]);

  const filteredLocations = useMemo(() => {
    const q = locationQuery.trim().toLowerCase();
    if (!q) return locations.slice(0, 12);
    return locations
      .filter(
        (loc) =>
          loc.name.toLowerCase().includes(q) ||
          loc.borough.toLowerCase().includes(q) ||
          loc.zip.includes(q),
      )
      .slice(0, 16);
  }, [locationQuery]);

  const filteredStates = useMemo(() => {
    const q = stateQuery.trim().toLowerCase();
    if (!q) return states;
    return states.filter(
      (s) =>
        s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q),
    );
  }, [stateQuery]);

  function go(next: Step) {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function handleDescriptionChange(text: string) {
    setDescription(text);
    setError("");
    if (text.trim().length >= 3) {
      const parsed = interpret(text);
      setNeeds(parsed.needs);
      setPlan((prev) => ({
        ...prev,
        ...(parsed.plan.insurer ? { insurer: parsed.plan.insurer } : {}),
        ...(parsed.plan.type ? { type: parsed.plan.type } : {}),
        ...(parsed.plan.funding ? { funding: parsed.plan.funding } : {}),
      }));
    } else if (text.trim() === "") {
      setNeeds(emptyNeeds);
    }
  }

  function loadPreset(text: string, autoJump = false) {
    const parsed = interpret(text);
    const nextPlan: Plan = { ...emptyPlan, ...parsed.plan };
    setDescription(text);
    setNeeds(parsed.needs);
    setPlan(nextPlan);
    setError("");
    setBoosts([]);
    if (autoJump && nextPlan.insurer && nextPlan.type) {
      setSelected("");
      setFilter("all");
      go("results");
    }
  }

  function toggleNeed(kind: Kind, value: string) {
    setNeeds((prev) => {
      const exists = prev[kind].includes(value);
      return {
        ...prev,
        [kind]: exists
          ? prev[kind].filter((item) => item !== value)
          : [...prev[kind], value],
      };
    });
    setError("");
  }

  function resetAll() {
    setDescription("");
    setNeeds(emptyNeeds);
    setPlan(emptyPlan);
    setBoosts([]);
    setError("");
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    if (!plan.insurer || !plan.type) {
      setError("Pick your insurer and plan type below so we can check network coverage.");
      return;
    }
    setError("");
    setSelected("");
    setFilter("all");
    go("results");
  }

  function toggleBoost(id: string) {
    setBoosts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function startCase() {
    if (!active) return;
    setPacket(buildPacket(active, needs, plan));
    setActivePacketIdx(0);
    setReviewedParts([]);
    setCopyStatus("");
    go("case");
  }

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(
        packet.map((part) => `${part.title}\n${part.content}`).join("\n\n"),
      );
      setCopyStatus("Full packet copied to clipboard.");
    } catch {
      setCopyStatus("Clipboard unavailable. Select the text or use Print / PDF.");
    }
  }

  async function copyPart(idx: number) {
    try {
      await navigator.clipboard.writeText(packet[idx].content);
      setCopyStatus(`Copied "${packet[idx].title}".`);
    } catch {
      setCopyStatus("Clipboard unavailable. Select the text to copy.");
    }
  }

  function toggleReviewed(idx: number) {
    setReviewedParts((prev) =>
      prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx],
    );
  }

  const rule = stateRule(plan.state);
  const experience =
    active && gap ? assessCase(gap, active, needs, plan) : null;
  const boostPoints = useMemo(
    () =>
      POWER_UPS.filter((p) => boosts.includes(p.id)).reduce(
        (sum, p) => sum + p.points,
        0,
      ),
    [boosts],
  );
  const totalCaseScore = experience
    ? Math.min(100, experience.score + boostPoints)
    : 0;
  const benefits = plan.type ? demoBenefits(plan.type) : null;
  const costs = active && benefits ? estimateCosts(active.provider.fee, benefits) : null;
  const sessionSavings =
    costs && !active?.inNetwork
      ? Math.max(0, costs.withoutAgreement - costs.sca)
      : 0;

  const canVisitResults = Boolean(plan.insurer && plan.type);
  const canVisitCase = packet.length > 0;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Modern Header */}
      <header className="topbar no-print">
        <div className="shell topbar-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => go("describe")}
          >
            <span className="brand-badge">
              <HeartHandshake size={19} />
            </span>
            <span>Keep My Therapist</span>
          </button>

          <nav className="step-pills" aria-label="Progress">
            <button
              type="button"
              className={`step-pill ${step === "describe" ? "active" : "done"}`}
              onClick={() => go("describe")}
            >
              <span className="step-num">
                {step !== "describe" ? <Check size={12} /> : "1"}
              </span>
              Your Needs
            </button>
            <button
              type="button"
              disabled={!canVisitResults}
              className={`step-pill ${step === "results" ? "active" : step === "case" ? "done" : ""}`}
              onClick={() => canVisitResults && go("results")}
            >
              <span className="step-num">
                {step === "case" ? <Check size={12} /> : "2"}
              </span>
              Map &amp; Odds
            </button>
            <button
              type="button"
              disabled={!canVisitCase}
              className={`step-pill ${step === "case" ? "active" : ""}`}
              onClick={() => canVisitCase && go("case")}
            >
              <span className="step-num">3</span>
              SCA Packet
            </button>
          </nav>

          <div className="hud-pill">
            {step === "describe" ? (
              <>
                <Sparkles size={14} />
                <span>{readinessSteps.count}/4 ready</span>
              </>
            ) : step === "results" && experience && !active?.inNetwork ? (
              <>
                <Trophy size={14} />
                <span>Case Score: {totalCaseScore}</span>
              </>
            ) : step === "case" ? (
              <>
                <CheckCircle2 size={14} />
                <span>
                  {reviewedParts.length}/{packet.length} reviewed
                </span>
              </>
            ) : (
              <>
                <MapPin size={14} />
                <span>NYC Demo</span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="shell flex-1 py-7 pb-14">
        {/* ================= STEP 1: DESCRIBE & INTERACTIVE BUILDER ================= */}
        {step === "describe" && (
          <div className="space-y-6 animate-pop">
            {/* Compact Modern Hero + Instant Demo Scenarios */}
            <section className="card-elevated relative overflow-hidden p-6 sm:p-8">
              <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--brand-deep)]">
                    <Sparkles size={13} />
                    NYC Mental Health · Single Case Agreement Builder
                  </span>
                  <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl leading-[1.06]">
                    Find a therapist who{" "}
                    <span className="text-[var(--brand)] italic">actually</span>{" "}
                    fits.
                  </h1>
                  <p className="mt-3 max-w-xl text-[15px] text-[var(--ink-soft)]">
                    Describe what you need or tap the traits below. See who is
                    open on the NYC map, compare real session costs, and build a
                    state-law-backed exception case when your network falls
                    short.
                  </p>
                </div>

                {/* Live Stage Demo Cards */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap size={13} className="text-[var(--accent)]" />
                      Quick demo scenarios
                    </span>
                    <span>1-click try</span>
                  </div>
                  {presets.map((preset, idx) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => loadPreset(preset.description, false)}
                      className="choice-card w-full group"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[var(--ink)] group-hover:text-[var(--brand-deep)]">
                          {preset.name}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            idx === 0
                              ? "bg-[var(--amber-soft)] text-[#92400e]"
                              : "bg-[var(--brand-soft)] text-[var(--brand-deep)]"
                          }`}
                        >
                          {idx === 0 ? "Triggers SCA" : "In-network match"}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--ink-muted)] line-clamp-2">
                        {preset.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <form onSubmit={submitSearch} className="space-y-6">
              {/* Step 1A: Natural Language Box */}
              <section className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-deep)]">
                      <Search size={18} />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                        1. Describe your ideal therapist
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        Type in plain English and watch your preference tags
                        light up automatically.
                      </p>
                    </div>
                  </div>
                  {(description || totalSelectedPrefs > 0 || plan.insurer) && (
                    <button
                      type="button"
                      onClick={resetAll}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
                    >
                      <RotateCcw size={13} />
                      Start over
                    </button>
                  )}
                </div>

                <textarea
                  id="description"
                  rows={3}
                  value={description}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  maxLength={1200}
                  placeholder="Example: Looking for an in-person female therapist near Park Slope who treats OCD with ERP, speaks Spanish, and has evening slots. I have a fully insured Aetna PPO."
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[#fafcfb] px-4 py-3.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:bg-white transition-colors resize-y"
                />

                {/* Live Active Profile Chips */}
                {totalSelectedPrefs > 0 && (
                  <div className="mt-4 rounded-2xl bg-[var(--surface-soft)] p-3.5 border border-[var(--border)]">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-deep)]">
                        Active therapist profile ({totalSelectedPrefs})
                      </span>
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        Tap any tag to remove
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {needs.location && (
                        <button
                          type="button"
                          onClick={() => setNeeds({ ...needs, location: "" })}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--brand)] px-3 py-1 text-xs font-bold text-[var(--brand-deep)] shadow-xs hover:bg-[var(--brand-soft)]"
                        >
                          <MapPin size={12} />
                          {needs.location}
                          <X size={12} />
                        </button>
                      )}
                      {kinds.flatMap((kind) =>
                        needs[kind].map((val) => (
                          <button
                            key={`${kind}-${val}`}
                            type="button"
                            onClick={() => toggleNeed(kind, val)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--border-strong)] px-3 py-1 text-xs font-bold text-[var(--ink)] shadow-xs hover:border-[var(--rose)] hover:text-[var(--rose)] transition-colors"
                          >
                            {val}
                            <X size={12} />
                          </button>
                        )),
                      )}
                      {needs.continuity && (
                        <button
                          type="button"
                          onClick={() =>
                            setNeeds({ ...needs, continuity: false })
                          }
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--accent)]"
                        >
                          <UserCheck size={12} />
                          Keeping current therapist (+10)
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* Step 1B: Zero-Dropdown Interactive Trait Picker */}
              <section className="card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Stethoscope size={18} />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                        2. Tap what matters to you
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        More specific clinical needs make network gaps easier to
                        prove.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Category Tabs */}
                <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
                  {(
                    [
                      {
                        id: "specialties",
                        label: "Focus",
                        icon: HeartHandshake,
                        count: needs.specialties.length,
                      },
                      {
                        id: "modalities",
                        label: "Approach",
                        icon: Sparkles,
                        count: needs.modalities.length,
                      },
                      {
                        id: "formatSchedule",
                        label: "Format & Time",
                        icon: Clock,
                        count:
                          needs.formats.length + needs.availability.length,
                      },
                      {
                        id: "languages",
                        label: "Language",
                        icon: Globe,
                        count: needs.languages.length,
                      },
                      {
                        id: "people",
                        label: "Age & Gender",
                        icon: Users,
                        count: needs.ages.length + needs.gender.length,
                      },
                      {
                        id: "location",
                        label: "NYC Area",
                        icon: MapPin,
                        count: needs.location ? 1 : 0,
                      },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`cat-tab ${activeTab === tab.id ? "active" : ""}`}
                      >
                        <Icon size={14} />
                        <span>{tab.label}</span>
                        {tab.count > 0 && (
                          <span className="cat-count">{tab.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Panels */}
                <div className="min-h-[120px] rounded-2xl border border-[var(--border)] bg-[#fafcfb] p-4">
                  {activeTab === "specialties" && (
                    <div className="flex flex-wrap gap-2">
                      {options.specialties.map((item) => {
                        const on = needs.specialties.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleNeed("specialties", item)}
                            className={`choice-pill ${on ? "selected" : ""}`}
                          >
                            {on && <Check size={14} />}
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === "modalities" && (
                    <div className="flex flex-wrap gap-2">
                      {options.modalities.map((item) => {
                        const on = needs.modalities.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleNeed("modalities", item)}
                            className={`choice-pill ${on ? "selected" : ""}`}
                          >
                            {on && <Check size={14} />}
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === "formatSchedule" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                          Visit format
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {options.formats.map((item) => {
                            const on = needs.formats.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleNeed("formats", item)}
                                className={`choice-card ${on ? "selected" : ""}`}
                              >
                                <span className="text-sm font-bold flex items-center gap-1.5">
                                  {on && (
                                    <Check
                                      size={14}
                                      className="text-[var(--brand-deep)]"
                                    />
                                  )}
                                  {item}
                                </span>
                                <span className="text-[11px] text-[var(--ink-muted)]">
                                  {item === "In person"
                                    ? "Strongest SCA factor"
                                    : "Video or phone"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                          Schedule
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {options.availability.map((item) => {
                            const on = needs.availability.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleNeed("availability", item)}
                                className={`choice-pill ${on ? "selected" : ""}`}
                              >
                                {on && <Check size={14} />}
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "languages" && (
                    <div className="flex flex-wrap gap-2">
                      {options.languages.map((item) => {
                        const on = needs.languages.includes(item);
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleNeed("languages", item)}
                            className={`choice-pill ${on ? "selected" : ""}`}
                          >
                            {on && <Check size={14} />}
                            {item}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === "people" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                          Client age group
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {options.ages.map((item) => {
                            const on = needs.ages.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleNeed("ages", item)}
                                className={`choice-pill ${on ? "selected" : ""}`}
                              >
                                {on && <Check size={14} />}
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                          Therapist gender
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {options.gender.map((item) => {
                            const on = needs.gender.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleNeed("gender", item)}
                                className={`choice-pill ${on ? "selected" : ""}`}
                              >
                                {on && <Check size={14} />}
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "location" && (
                    <div className="space-y-3">
                      <div className="relative">
                        <Search
                          size={15}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                        />
                        <input
                          type="text"
                          value={locationQuery}
                          onChange={(e) => setLocationQuery(e.target.value)}
                          placeholder="Filter by neighborhood, borough, or ZIP (e.g. Park Slope, 11215)..."
                          className="w-full rounded-xl border border-[var(--border-strong)] bg-white pl-9 pr-4 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setNeeds({ ...needs, location: "" })}
                          className={`choice-pill !py-1.5 !px-3 !text-xs ${needs.location === "" ? "selected" : ""}`}
                        >
                          Anywhere in NYC
                        </button>
                        {boroughs.map((borough) => (
                          <button
                            key={borough}
                            type="button"
                            onClick={() =>
                              setNeeds({ ...needs, location: borough })
                            }
                            className={`choice-pill !py-1.5 !px-3 !text-xs ${needs.location === borough ? "selected" : ""}`}
                          >
                            {borough}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border)]">
                        {filteredLocations.map((loc) => (
                          <button
                            key={loc.zip}
                            type="button"
                            onClick={() =>
                              setNeeds({ ...needs, location: loc.name })
                            }
                            className={`choice-pill !py-1.5 !px-3 !text-xs ${needs.location === loc.name ? "selected" : ""}`}
                          >
                            {loc.name} · {loc.zip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Continuity of Care Bonus Card */}
                <button
                  type="button"
                  onClick={() =>
                    setNeeds({ ...needs, continuity: !needs.continuity })
                  }
                  className={`choice-card mt-4 w-full !flex-row items-center justify-between gap-3 ${
                    needs.continuity ? "selected-indigo" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-xl ${
                        needs.continuity
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--surface-soft)] text-[var(--ink-soft)]"
                      }`}
                    >
                      <UserCheck size={18} />
                    </span>
                    <div>
                      <span className="block text-sm font-bold text-[var(--ink)]">
                        I am trying to keep a therapist I already see
                      </span>
                      <span className="block text-xs text-[var(--ink-muted)]">
                        Adds continuity-of-care context and federal 90-day rules
                        to your request
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--accent)]">
                    +10 pts
                  </span>
                </button>
              </section>

              {/* Step 1C: Zero-Dropdown Insurance & State Law Picker */}
              <section className="card p-6 space-y-5">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-deep)]">
                    <ShieldCheck size={18} />
                  </span>
                  <div>
                    <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                      3. Your insurance &amp; state rules
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      We match your insurer network and apply the exact state
                      laws for your plan.
                    </p>
                  </div>
                </div>

                {/* Insurer pills */}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                    Insurer
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.entries(insurers) as [Insurer, string][]).map(
                      ([key, name]) => {
                        const on = plan.insurer === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setPlan({ ...plan, insurer: key });
                              setError("");
                            }}
                            className={`choice-pill ${on ? "selected" : ""}`}
                          >
                            {on ? <Check size={14} /> : <Building2 size={14} />}
                            {name}
                          </button>
                        );
                      },
                    )}
                  </div>
                </div>

                {/* Plan Type + Funding side by side */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                      Plan type
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {(["PPO", "EPO", "HMO"] as const).map((t) => {
                        const on = plan.type === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setPlan({ ...plan, type: t });
                              setError("");
                            }}
                            className={`choice-card ${on ? "selected" : ""}`}
                          >
                            <span className="text-base font-extrabold">
                              {t}
                            </span>
                            <span className="text-[11px] font-semibold text-[var(--brand-deep)]">
                              {PLAN_TYPE_INFO[t].tag}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)] leading-snug">
                              {PLAN_TYPE_INFO[t].hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)] mb-2.5">
                      Plan funding
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {FUNDING_INFO.map((f) => {
                        const on = plan.funding === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setPlan({ ...plan, funding: f.id })}
                            className={`choice-card ${on ? "selected" : ""}`}
                          >
                            <span className="text-sm font-bold leading-tight">
                              {f.label}
                            </span>
                            <span className="text-[11px] font-semibold text-[var(--brand-deep)]">
                              {f.badge}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)] leading-snug">
                              {f.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* State Picker with Live Law Badge */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Plan state (determines SCA laws)
                    </p>
                    {rule && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-0.5 text-xs font-bold text-[var(--brand-deep)]">
                        <Scale size={12} />
                        {rule.name}: {rule.classification}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_STATES.map((code) => {
                      const s = stateRule(code);
                      if (!s) return null;
                      const on = plan.state === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            setPlan({ ...plan, state: code });
                            setStateSearchOpen(false);
                          }}
                          className={`choice-pill ${on ? "selected" : ""}`}
                        >
                          {on && <Check size={14} />}
                          {s.name}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setStateSearchOpen((v) => !v)}
                      className="choice-pill !border-dashed"
                    >
                      <Search size={13} />
                      {stateSearchOpen
                        ? "Hide all 50 states"
                        : "All 50 states + DC"}
                    </button>
                  </div>

                  {stateSearchOpen && (
                    <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[#fafcfb] p-3.5 space-y-2.5 animate-pop">
                      <input
                        type="text"
                        value={stateQuery}
                        onChange={(e) => setStateQuery(e.target.value)}
                        placeholder="Search any state (e.g. Pennsylvania, Washington, DC)..."
                        className="w-full rounded-xl border border-[var(--border-strong)] bg-white px-3.5 py-2 text-sm"
                      />
                      <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                        {filteredStates.map((s) => {
                          const on = plan.state === s.code;
                          return (
                            <button
                              key={s.code}
                              type="button"
                              onClick={() => {
                                setPlan({ ...plan, state: s.code });
                                setStateSearchOpen(false);
                              }}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                                on
                                  ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-deep)]"
                                  : "border-[var(--border)] bg-white hover:border-[var(--brand)]"
                              }`}
                            >
                              <span>{s.name}</span>
                              <span className="text-[10px] text-[var(--ink-muted)]">
                                {s.code}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Gamified Readiness Footer Bar */}
              <section className="card-elevated p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
                      <Flame
                        size={15}
                        className={
                          readinessSteps.count === 4
                            ? "text-[var(--brand)]"
                            : "text-[var(--amber)]"
                        }
                      />
                      {readinessSteps.count === 4
                        ? "Profile complete! Ready to map matches & test network gaps."
                        : `Match readiness: ${readinessSteps.count} of 4 complete`}
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      No account needed
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { done: readinessSteps.hasCare, label: "Care needs" },
                      { done: readinessSteps.hasLogistics, label: "Area/Format" },
                      { done: readinessSteps.hasInsurer, label: "Insurer" },
                      { done: readinessSteps.hasPlanType, label: "Plan type" },
                    ].map((seg) => (
                      <div key={seg.label} className="space-y-1">
                        <div className="h-2 rounded-full bg-[#e6ede9] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--brand)] bar-fill"
                            style={{ width: seg.done ? "100%" : "0%" }}
                          />
                        </div>
                        <span className="block text-[10px] font-semibold text-[var(--ink-muted)]">
                          {seg.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  {error && (
                    <p
                      className="text-xs font-bold text-[var(--rose)]"
                      role="alert"
                    >
                      {error}
                    </p>
                  )}
                </div>

                <button type="submit" className="btn-primary shrink-0">
                  Explore NYC Matches
                  <ArrowRight size={17} />
                </button>
              </section>
            </form>
          </div>
        )}

        {/* ================= STEP 2: RESULTS, MAP, GAP & GAMIFIED CASE LAB ================= */}
        {step === "results" && gap && (
          <div className="space-y-6 animate-pop">
            {/* Top Context Bar */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => go("describe")}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-deep)] hover:underline mb-2"
                >
                  <ArrowLeft size={14} />
                  Edit needs or insurance
                </button>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]">
                  Your NYC therapist matches
                </h1>
                <p className="text-sm text-[var(--ink-soft)] mt-1">
                  {needs.location || "All NYC"} ·{" "}
                  {plan.insurer ? insurers[plan.insurer] : ""} {plan.type} ·{" "}
                  {rule?.name ?? plan.state} · Sample directory
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "all", label: `All (${ranked.length})` },
                    {
                      id: "network",
                      label: `In network (${ranked.filter((r) => r.inNetwork).length})`,
                    },
                    {
                      id: "oon",
                      label: `Out of network (${ranked.filter((r) => !r.inNetwork).length})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilter(tab.id);
                      setSelected("");
                    }}
                    className={`choice-pill !py-1.5 !px-3.5 !text-xs ${
                      filter === tab.id ? "selected" : ""
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Ranked Cards + Interactive NYC Map */}
            <section className="grid gap-5 lg:grid-cols-[0.95fr_1.15fr]">
              <div className="card overflow-hidden flex flex-col">
                <div className="border-b border-[var(--border)] px-5 py-3.5 flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--ink)]">
                    Ranked by your criteria
                  </span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    Tap a therapist to inspect
                  </span>
                </div>
                <div className="max-h-[430px] overflow-y-auto divide-y divide-[var(--border)] p-2">
                  {shown.length > 0 ? (
                    shown.map((match) => {
                      const { provider } = match;
                      const st = matchStatus(match);
                      const isSelected = active?.provider.id === provider.id;
                      return (
                        <button
                          key={provider.id}
                          type="button"
                          onClick={() => select(provider.id)}
                          className={`w-full text-left flex items-center gap-3.5 rounded-2xl p-3 transition-all ${
                            isSelected
                              ? "bg-[var(--brand-soft)] ring-2 ring-[var(--brand)]"
                              : "hover:bg-[var(--surface-soft)]"
                          }`}
                        >
                          <div
                            className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-xs font-extrabold ${
                              st.tone === "emerald"
                                ? "bg-[#d5f0e5] text-[var(--brand-deep)]"
                                : st.tone === "amber"
                                  ? "bg-[var(--amber-soft)] text-[#92400e]"
                                  : "bg-[#e8edf0] text-[#475569]"
                            }`}
                          >
                            {provider.name
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-bold text-sm text-[var(--ink)]">
                                {provider.name}
                              </span>
                              <span className="text-xs font-semibold text-[var(--ink-muted)]">
                                {provider.credential}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--ink-muted)] truncate">
                              {provider.neighborhood} · {provider.borough}
                              {match.distance !== null
                                ? ` · ${match.distance.toFixed(1)} mi`
                                : ""}
                            </p>
                            <span
                              className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                st.tone === "emerald"
                                  ? "bg-[#d5f0e5] text-[#065f46]"
                                  : st.tone === "amber"
                                    ? "bg-[var(--amber-soft)] text-[#92400e]"
                                    : "bg-[#e8edf0] text-[#475569]"
                              }`}
                            >
                              {st.label}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="block text-lg font-extrabold text-[var(--brand-deep)] leading-none">
                              {match.fit !== null ? `${match.fit}%` : "N/A"}
                            </span>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                              match
                            </span>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-6 text-center text-sm text-[var(--ink-muted)]">
                      No therapists in this filter. Switch to All to see
                      out-of-network matches.
                    </div>
                  )}
                </div>
              </div>

              <div className="card overflow-hidden flex flex-col">
                <div className="flex-1 min-h-[380px]">
                  <ProviderMap
                    matches={shown}
                    selected={active?.provider.id ?? ""}
                    onSelect={select}
                    location={needs.location}
                  />
                </div>
                <div className="border-t border-[var(--border)] bg-white px-4 py-2.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-semibold text-[var(--ink-soft)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0D7A5F]" />
                    In network, open
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
                    Out of network, open
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
                    No opening
                  </span>
                </div>
              </div>
            </section>

            {/* Selected Therapist Detail + Visual Cost Comparison */}
            {active && costs && benefits && (
              <section className="card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)]">
                        {active.provider.name}
                      </h2>
                      <span className="rounded-full bg-[var(--surface-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--ink-soft)]">
                        {active.provider.credential}
                      </span>
                      {sessionSavings > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-0.5 text-xs font-extrabold text-[var(--brand-deep)]">
                          <Sparkles size={12} />
                          Save {money(sessionSavings)} / session with an SCA
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[var(--ink-soft)] mt-1">
                      {active.provider.neighborhood} ·{" "}
                      {active.provider.formats.join(" & ")}
                      {active.distance !== null
                        ? ` · ${active.distance.toFixed(1)} mi straight line`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-soft)] bg-[var(--surface-soft)] px-3.5 py-2 rounded-xl">
                    <CalendarDays size={15} className="text-[var(--brand)]" />
                    {active.provider.openingDays === null
                      ? "No sample opening"
                      : `Opening in ${active.provider.openingDays} business days`}
                  </div>
                </div>

                {/* Fit tags */}
                <div className="flex flex-wrap gap-2">
                  {active.reasons.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--brand-deep)]"
                    >
                      <Check size={13} />
                      {r}
                    </span>
                  ))}
                  {active.missing.map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink-muted)]"
                    >
                      <Info size={13} />
                      Missing: {m}
                    </span>
                  ))}
                </div>

                {/* Cost Comparison Cards */}
                <div className="grid gap-3 sm:grid-cols-3">
                  {active.inNetwork ? (
                    <div className="rounded-2xl border-2 border-[var(--brand)] bg-[var(--brand-soft)] p-4 sm:col-span-3 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-deep)]">
                          Estimated in-network cost
                        </span>
                        <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                          {benefits.inNetworkCopay === null
                            ? `${benefits.inNetworkCoinsurance * 100}% sample coinsurance`
                            : "Standard in-network copay"}
                        </p>
                      </div>
                      <span className="text-3xl font-extrabold text-[var(--brand-deep)]">
                        {money(costs.network)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-2xl border border-[var(--border)] bg-[#fafcfb] p-4">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Sticker fee
                        </span>
                        <div className="mt-1 text-3xl font-extrabold text-[var(--ink)]">
                          {money(costs.fee)}
                        </div>
                        <span className="text-xs text-[var(--ink-muted)]">
                          Full out-of-pocket rate
                        </span>
                      </div>
                      <div className="rounded-2xl border border-[var(--border)] bg-[#fafcfb] p-4">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Without an SCA
                        </span>
                        <div className="mt-1 text-3xl font-extrabold text-[var(--ink)]">
                          {money(costs.withoutAgreement)}
                        </div>
                        <span className="text-xs text-[var(--ink-muted)]">
                          {benefits.outOfNetworkCovered
                            ? `${money(costs.reimbursement)} est. reimbursement`
                            : "No OON benefit assumed"}
                        </span>
                      </div>
                      <div className="rounded-2xl border-2 border-[var(--brand)] bg-[var(--brand-soft)] p-4 relative overflow-hidden">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-deep)]">
                          With an approved SCA
                        </span>
                        <div className="mt-1 text-3xl font-extrabold text-[var(--brand-deep)]">
                          {money(costs.sca)}
                        </div>
                        <span className="text-xs font-semibold text-[var(--brand-deep)]">
                          In-network cost-sharing
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {!active.inNetwork && benefits.outOfNetworkCovered && (
                  <details className="text-xs text-[var(--ink-soft)]">
                    <summary className="cursor-pointer font-bold text-[var(--brand-deep)]">
                      See deductible &amp; coinsurance math
                    </summary>
                    <p className="mt-1.5 leading-relaxed">
                      Illustrative example: {money(benefits.outOfNetworkDeductible)}{" "}
                      remaining deductible, {money(costs.allowed)} plan allowed
                      rate, and {benefits.outOfNetworkCoinsurance * 100}%
                      coinsurance. After your deductible is met, your plan pays{" "}
                      {money(costs.reimbursementAfterDeductible)} and you pay{" "}
                      {money(costs.afterDeductible)}.
                    </p>
                  </details>
                )}
              </section>
            )}

            {/* Gamified Network Gap Eliminator + Case Strength Lab */}
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Left: Network Gap Funnel */}
              <section className="card p-6 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--amber-soft)] text-[#92400e]">
                        <ClipboardList size={18} />
                      </span>
                      <div>
                        <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                          Network Gap Eliminator
                        </h2>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Watch the insurer&apos;s directory shrink step by step
                        </p>
                      </div>
                    </div>
                    {gap.listed.length > 0 && gap.usable.length === 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--brand-deep)]">
                        <Award size={12} />
                        Gap proven
                      </span>
                    )}
                  </div>

                  <div className="space-y-3.5">
                    {[
                      {
                        label: "Listed in network",
                        count: gap.listed.length,
                      },
                      {
                        label: "Match care & language needs",
                        count: gap.clinical.length,
                      },
                      {
                        label: gap.wait
                          ? `Opening within ${gap.wait} business days`
                          : "Have a listed opening",
                        count: gap.timely.length,
                      },
                      {
                        label:
                          needs.formats.length === 1 &&
                          needs.formats[0] === "In person"
                            ? "Can see you in person"
                            : "Match your visit format",
                        count: gap.usable.length,
                      },
                      {
                        label: "Match schedule & preferences",
                        count: gap.preferences.length,
                      },
                    ].map((row, idx) => {
                      const pct = gap.listed.length
                        ? Math.round((row.count / gap.listed.length) * 100)
                        : 0;
                      const isZero = row.count === 0;
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="flex items-center gap-2 text-[var(--ink)]">
                              <span
                                className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${
                                  isZero
                                    ? "bg-[var(--rose-soft)] text-[var(--rose)]"
                                    : "bg-[var(--surface-soft)] text-[var(--ink-soft)]"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              {row.label}
                            </span>
                            <span
                              className={`text-sm font-extrabold ${
                                isZero
                                  ? "text-[var(--rose)]"
                                  : "text-[var(--brand-deep)]"
                              }`}
                            >
                              {row.count}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#edf2ef] overflow-hidden">
                            <div
                              className={`h-full rounded-full bar-fill ${
                                isZero ? "bg-[var(--rose)]" : "bg-[var(--brand)]"
                              }`}
                              style={{ width: `${Math.max(pct, isZero ? 0 : 4)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] text-[var(--ink-muted)] pt-2 border-t border-[var(--border)]">
                  Sample NYC directory counts. Always verify real openings and
                  travel time with your insurer before filing.
                </p>
              </section>

              {/* Right: Gamified Case Strength Lab */}
              {active && !active.inNetwork && experience ? (
                <section className="card-elevated p-6 flex flex-col justify-between space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                        <Trophy size={18} />
                      </span>
                      <div>
                        <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                          Case Strength Lab
                        </h2>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Toggle real-world evidence to level up your SCA case
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
                    <RadialGauge
                      score={totalCaseScore}
                      baseScore={experience.score}
                      boostPoints={boostPoints}
                    />
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Top base factors
                      </p>
                      {experience.factors.slice(0, 4).map((f) => (
                        <div
                          key={f.label}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-soft)] px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-[var(--ink)]">
                            {f.label}
                          </span>
                          <span
                            className={`font-extrabold ${
                              f.points > 0
                                ? "text-[var(--brand-deep)]"
                                : "text-[var(--ink-muted)]"
                            }`}
                          >
                            +{f.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Power-Ups */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
                      <Zap size={13} />
                      Power up your case (tap to simulate adding evidence)
                    </p>
                    <div className="space-y-2">
                      {POWER_UPS.map((p) => {
                        const on = boosts.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleBoost(p.id)}
                            className={`choice-card w-full !py-2.5 !px-3.5 !flex-row items-center justify-between gap-3 ${
                              on ? "selected-indigo" : ""
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                                  on
                                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                    : "border-[var(--border-strong)] bg-white"
                                }`}
                              >
                                {on && <Check size={12} />}
                              </span>
                              <div>
                                <span className="block text-xs font-bold text-[var(--ink)]">
                                  {p.title}
                                </span>
                                <span className="block text-[11px] text-[var(--ink-muted)]">
                                  {p.detail}
                                </span>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                              +{p.points}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[var(--ink-muted)]">
                      {rule?.name ?? plan.state} ·{" "}
                      {plan.funding === "fully-insured"
                        ? "Fully insured"
                        : plan.funding === "self-funded"
                          ? "Self-funded"
                          : "Funding unconfirmed"}
                    </span>
                    <button
                      type="button"
                      onClick={startCase}
                      className="btn-primary"
                    >
                      Generate SCA Packet
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </section>
              ) : (
                <section className="card p-6 flex flex-col items-center justify-center text-center space-y-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-deep)]">
                    <CheckCircle2 size={24} />
                  </span>
                  <h2 className="text-lg font-bold text-[var(--ink)]">
                    Great news: this therapist is in network!
                  </h2>
                  <p className="text-sm text-[var(--ink-soft)] max-w-sm">
                    You do not need a Single Case Agreement for an in-network
                    therapist. Pick an out-of-network therapist on the left to
                    preview the SCA Case Lab.
                  </p>
                </section>
              )}
            </div>
          </div>
        )}

        {/* ================= STEP 3: INTERACTIVE SCA PACKET STUDIO ================= */}
        {step === "case" && (
          <div className="space-y-6 animate-pop">
            <div className="flex flex-wrap items-end justify-between gap-4 no-print">
              <div>
                <button
                  type="button"
                  onClick={() => go("results")}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-deep)] hover:underline mb-2"
                >
                  <ArrowLeft size={14} />
                  Back to matches &amp; map
                </button>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--ink)]">
                  Your SCA Request Packet
                </h1>
                <p className="text-sm text-[var(--ink-soft)] mt-1">
                  Review and customize each section, check them off, then copy
                  or save as PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={copyAll}
                  className="btn-secondary"
                >
                  <Copy size={15} />
                  Copy full packet
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary"
                >
                  <Printer size={15} />
                  Print / Save PDF
                </button>
              </div>
            </div>

            {copyStatus && (
              <div
                role="status"
                className="no-print rounded-xl bg-[var(--brand-soft)] border border-[var(--brand)] px-4 py-2.5 text-xs font-bold text-[var(--brand-deep)]"
              >
                {copyStatus}
              </div>
            )}

            {/* Gamified Readiness Progress Bar */}
            <section className="card p-5 no-print">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-sm font-bold text-[var(--ink)] inline-flex items-center gap-2">
                  <Trophy
                    size={16}
                    className={
                      reviewedParts.length === packet.length && packet.length > 0
                        ? "text-[var(--brand)]"
                        : "text-[var(--accent)]"
                    }
                  />
                  {reviewedParts.length === packet.length && packet.length > 0
                    ? "All sections reviewed! Your packet is ready to export."
                    : `Packet checklist: ${reviewedParts.length} of ${packet.length} sections reviewed`}
                </span>
                <span className="text-xs font-bold text-[var(--brand-deep)]">
                  {packet.length
                    ? Math.round((reviewedParts.length / packet.length) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#e8efeb] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--brand)] bar-fill"
                  style={{
                    width: `${
                      packet.length
                        ? (reviewedParts.length / packet.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>

              {/* Section Tabs */}
              <div className="mt-4 flex flex-wrap gap-2">
                {packet.map((part, idx) => {
                  const done = reviewedParts.includes(idx);
                  const isCurrent = activePacketIdx === idx;
                  return (
                    <button
                      key={part.title}
                      type="button"
                      onClick={() => setActivePacketIdx(idx)}
                      className={`cat-tab ${isCurrent ? "active" : ""}`}
                    >
                      {done ? (
                        <CheckCircle2
                          size={14}
                          className={
                            isCurrent ? "text-[#34d399]" : "text-[var(--brand)]"
                          }
                        />
                      ) : (
                        <FileText size={14} />
                      )}
                      <span>{part.title}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Active Editable Packet Section (Screen) */}
            {packet[activePacketIdx] && (
              <section className="card-elevated p-6 space-y-4 no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold text-[var(--ink)]">
                      {packet[activePacketIdx].title}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Demo draft. Replace bracketed placeholders with your real
                      details before sending.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyPart(activePacketIdx)}
                      className="choice-pill !py-1.5 !px-3 !text-xs"
                    >
                      <Copy size={13} />
                      Copy section
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleReviewed(activePacketIdx)}
                      className={`choice-pill !py-1.5 !px-3.5 !text-xs ${
                        reviewedParts.includes(activePacketIdx)
                          ? "selected"
                          : ""
                      }`}
                    >
                      <Check size={13} />
                      {reviewedParts.includes(activePacketIdx)
                        ? "Reviewed"
                        : "Mark reviewed"}
                    </button>
                  </div>
                </div>

                <textarea
                  rows={activePacketIdx === 0 ? 16 : 10}
                  value={packet[activePacketIdx].content}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCopyStatus("");
                    setPacket((prev) =>
                      prev.map((item, idx) =>
                        idx === activePacketIdx
                          ? { ...item, content: val }
                          : item,
                      ),
                    );
                  }}
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[#fafcfb] p-4 font-mono text-[13px] leading-relaxed text-[var(--ink)] focus:border-[var(--brand)] focus:bg-white"
                />

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    disabled={activePacketIdx === 0}
                    onClick={() => setActivePacketIdx((i) => Math.max(0, i - 1))}
                    className="btn-secondary !py-2 !px-3.5 !text-xs disabled:opacity-40"
                  >
                    <ArrowLeft size={14} />
                    Previous section
                  </button>
                  <button
                    type="button"
                    disabled={activePacketIdx === packet.length - 1}
                    onClick={() =>
                      setActivePacketIdx((i) =>
                        Math.min(packet.length - 1, i + 1),
                      )
                    }
                    className="btn-primary !py-2 !px-4 !text-xs disabled:opacity-40"
                  >
                    Next section
                    <ArrowRight size={14} />
                  </button>
                </div>
              </section>
            )}

            {/* Print-Only Full Packet */}
            <div className="print-only space-y-6">
              {packet.map((part) => (
                <div key={part.title}>
                  <h2 className="text-lg font-bold mb-2">{part.title}</h2>
                  <div>{part.content}</div>
                </div>
              ))}
            </div>

            {/* State & Federal Law Citations */}
            <section className="card p-6 space-y-4 no-print">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-deep)]">
                  <Scale size={18} />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-[var(--ink)]">
                    State &amp; federal rules cited in this draft
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {rule?.name}: {rule?.classification}. {rule?.verification}.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[...(rule?.citations ?? []), ...federal].map((link) => (
                  <a
                    key={link.name}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[#fafcfb] px-3 py-2 text-xs font-bold text-[var(--brand-deep)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] transition-colors"
                  >
                    {link.name}
                    <ExternalLink size={12} />
                  </a>
                ))}
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Educational information, not legal advice. Confirm current state
                law and plan documents before submitting anything.
              </p>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border)] bg-white/70 py-5 no-print">
        <div className="shell flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <span className="font-bold text-[var(--ink)] inline-flex items-center gap-1.5">
            <HeartHandshake size={15} className="text-[var(--brand)]" />
            Keep My Therapist
          </span>
          <span>
            Live demo only. Profiles, availability, network status, and fees are
            sample data. Nothing is sent to an insurer.
          </span>
        </div>
      </footer>
    </div>
  );
}
