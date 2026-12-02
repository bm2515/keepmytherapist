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
  Globe,
  HeartHandshake,
  Info,
  MapPin,
  Play,
  Printer,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Stethoscope,
  Sun,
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

const HOW_IT_WORKS = [
  {
    num: "01",
    title: "Find your real fit",
    body: "Match on specialty, language, in-person care, and neighborhood across NYC.",
    bg: "var(--surface-sun)",
    iconBg: "#ffc20e",
    iconColor: "#5c3d00",
    icon: Search,
  },
  {
    num: "02",
    title: "Prove the network gap",
    body: "Filter your insurer's directory step by step to show zero usable in-network openings.",
    bg: "var(--surface-sky)",
    iconBg: "#0061ef",
    iconColor: "#ffffff",
    icon: ClipboardList,
  },
  {
    num: "03",
    title: "Apply your state law",
    body: "Cite the exact access rule for your state, like NY's 10-day wait and 3-day reply clock.",
    bg: "var(--surface-lavender)",
    iconBg: "#6c5ce7",
    iconColor: "#ffffff",
    icon: Scale,
  },
  {
    num: "04",
    title: "Assemble your packet",
    body: "Generate a ready-to-edit request letter, call log, and therapist note checklist.",
    bg: "var(--surface-mint)",
    iconBg: "#00a878",
    iconColor: "#ffffff",
    icon: FileText,
  },
] as const;

const POWER_UPS = [
  {
    id: "calls",
    title: "Log 3 in-network calls",
    detail: "Dates, names, and wait times showing no usable opening",
    points: 12,
  },
  {
    id: "clinical",
    title: "Therapist clinical note",
    detail: "Short note explaining why this exact modality is needed",
    points: 10,
  },
  {
    id: "travel",
    title: "Document transit time",
    detail: "Commute time to the nearest participating options",
    points: 8,
  },
] as const;

const PLAN_TYPE_INFO: Record<PlanType, { tag: string; hint: string }> = {
  PPO: { tag: "Flexible", hint: "Partial OON benefits" },
  EPO: { tag: "In-network only", hint: "SCA unlocks coverage" },
  HMO: { tag: "Strict network", hint: "Needs an exception" },
};

const FUNDING_INFO = [
  {
    id: "fully-insured" as const,
    label: "Fully insured",
    badge: "State law applies",
  },
  {
    id: "self-funded" as const,
    label: "Self-funded (ERISA)",
    badge: "Federal rules",
  },
  {
    id: "unknown" as const,
    label: "Not sure yet",
    badge: "We will note it",
  },
];

function HeadspaceArt() {
  return (
    <svg
      viewBox="0 0 360 220"
      fill="none"
      className="w-full max-w-[330px] h-auto select-none"
      aria-hidden="true"
    >
      {/* Soft warm sky backdrop */}
      <rect width="360" height="220" rx="28" fill="#FFF4D2" />
      {/* Soft clouds */}
      <circle cx="72" cy="64" r="24" fill="#FFFFFF" opacity="0.85" />
      <circle cx="96" cy="58" r="30" fill="#FFFFFF" opacity="0.85" />
      <circle cx="122" cy="66" r="20" fill="#FFFFFF" opacity="0.85" />
      <circle cx="272" cy="52" r="18" fill="#FFFFFF" opacity="0.75" />
      <circle cx="292" cy="48" r="22" fill="#FFFFFF" opacity="0.75" />
      {/* Gentle hills */}
      <path
        d="M0 175 C70 132, 155 142, 225 170 C275 190, 320 155, 360 165 L360 220 L0 220 Z"
        fill="#FFE0B5"
      />
      <path
        d="M0 192 C95 162, 195 174, 360 190 L360 220 L0 220 Z"
        fill="#F8B57A"
      />
      {/* Smiling Headspace-style sun orb */}
      <circle cx="185" cy="112" r="52" fill="#F47D31" />
      <circle cx="185" cy="112" r="64" stroke="#FFC20E" strokeWidth="4" strokeDasharray="8 10" opacity="0.65" />
      {/* Calm happy eyes & smile */}
      <path
        d="M166 108 C169 103, 175 103, 178 108"
        stroke="#2B2523"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M192 108 C195 103, 201 103, 204 108"
        stroke="#2B2523"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M174 123 C180 130, 190 130, 196 123"
        stroke="#2B2523"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Rosy cheeks */}
      <circle cx="162" cy="118" r="5" fill="#FF9E66" opacity="0.9" />
      <circle cx="208" cy="118" r="5" fill="#FF9E66" opacity="0.9" />
    </svg>
  );
}

function matchStatus(match: Match) {
  if (match.inNetwork && match.provider.openingDays !== null) {
    return {
      label: `In network · ${match.provider.openingDays}d wait`,
      tone: "mint",
    };
  }
  if (match.inNetwork) {
    return { label: "In network · Full", tone: "stone" };
  }
  if (match.provider.openingDays === null) {
    return { label: "Out of network · Full", tone: "stone" };
  }
  return {
    label: `Out of network · ${match.provider.openingDays}d wait`,
    tone: "orange",
  };
}

function tierForScore(score: number) {
  if (score >= 85) return { label: "SCA Ready", color: "#00a878", bg: "#e6f7f1" };
  if (score >= 70) return { label: "Strong Case", color: "#00a878", bg: "#e6f7f1" };
  if (score >= 45) return { label: "Competitive", color: "#f47d31", bg: "#ffefe3" };
  return { label: "Building", color: "#6c5ce7", bg: "#f2eeff" };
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
  const radius = 56;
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
            stroke="#efe6e0"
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
          <span className="font-display text-3xl font-black text-[var(--ink)]">
            {clamped}
          </span>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            of 100
          </span>
        </div>
      </div>
      <span
        className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold"
        style={{ background: tier.bg, color: tier.color }}
      >
        <Trophy size={13} />
        {tier.label}
      </span>
      <span className="mt-1 text-[11px] font-semibold text-[var(--ink-muted)]">
        Base {baseScore}
        {boostPoints > 0 ? ` + ${boostPoints} evidence` : ""}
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
      setError("Pick an insurer and plan type below so we can check your network.");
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

  // Live 4-pillar case blueprint for Step 2 & Step 3
  const nyActive = rule?.code === "NY" && plan.funding === "fully-insured";
  const casePillars =
    active && gap
      ? [
          {
            title: "1. Network gap",
            ready: gap.listed.length > 0 && gap.usable.length === 0,
            bg: "var(--surface-sun)",
            headline:
              gap.usable.length === 0
                ? `0 of ${gap.listed.length} in-network fit`
                : `${gap.usable.length} in-network available`,
            detail:
              gap.usable.length === 0
                ? "No in-network provider matches your clinical needs, timing, and visit format."
                : "We still document wait times and fit for any alternatives.",
          },
          {
            title: "2. State law hook",
            ready: nyActive,
            bg: "var(--surface-lavender)",
            headline: nyActive
              ? "NY 11 NYCRR 38.5 (3-day clock)"
              : `${rule?.name ?? plan.state} (${plan.funding === "self-funded" ? "ERISA" : "verify law"})`,
            detail: nyActive
              ? "Insurer has 3 business days to find a match or approve an OON referral."
              : "Draft notes your plan funding and cites applicable federal protections.",
          },
          {
            title: "3. Clinical fit",
            ready: (active.fit ?? 0) >= 80,
            bg: "var(--surface-sky)",
            headline: `${active.provider.name} (${active.fit ?? 0}% fit)`,
            detail:
              active.provider.openingDays !== null
                ? `Available in ${active.provider.openingDays} business days (${active.provider.formats.join(" / ")}).`
                : "Matches your requested clinical profile.",
          },
          {
            title: "4. Cost impact",
            ready: sessionSavings > 0,
            bg: "var(--surface-mint)",
            headline:
              sessionSavings > 0
                ? `Save ${money(sessionSavings)} / session`
                : costs
                  ? `${money(costs.sca)} estimated copay`
                  : "In-network rate",
            detail: costs
              ? `Brings out-of-pocket cost from ${money(costs.withoutAgreement)} down to ${money(costs.sca)}.`
              : "Requests in-network cost-sharing.",
          },
        ]
      : [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Warm Headspace Sticky Header */}
      <header className="topbar no-print">
        <div className="shell topbar-inner">
          <button
            type="button"
            className="brand-mark"
            onClick={() => go("describe")}
          >
            <span className="brand-orb">
              <Sun size={18} />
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
              Map &amp; Case Lab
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

          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--orange-soft)] px-3.5 py-1.5 text-xs font-extrabold text-[var(--orange-deep)]">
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
                  {reviewedParts.length}/{packet.length} checked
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
        {/* ================= STEP 1: WARM HEADSPACE LANDING + BUILDER ================= */}
        {step === "describe" && (
          <div className="space-y-6 animate-pop">
            {/* Warm Sunny Hero */}
            <section className="hs-card overflow-hidden p-6 sm:p-8">
              <div className="grid gap-7 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
                <div className="space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--orange-soft)] px-3.5 py-1 text-xs font-extrabold text-[var(--orange-deep)]">
                    <Sun size={13} />
                    Patient-first mental health care · NYC
                  </span>
                  <h1 className="font-display text-4xl font-black tracking-tight text-[var(--ink)] sm:text-5xl leading-[1.08]">
                    Therapy that fits, without the{" "}
                    <span className="text-[var(--orange)]">insurance maze</span>
                    .
                  </h1>
                  <p className="text-[15px] text-[var(--ink-soft)] max-w-xl">
                    Tell us who you are looking for. We map NYC therapists, show
                    what a session really costs, and build a state-law-backed
                    Single Case Agreement when your plan falls short.
                  </p>

                  {/* 1-Click Live Stage Demo Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => loadPreset(presets[0].description, true)}
                      className="btn-orange"
                    >
                      <Play size={15} fill="currentColor" />
                      Run Live OCD Demo (SCA)
                    </button>
                    <button
                      type="button"
                      onClick={() => loadPreset(presets[1].description, true)}
                      className="btn-soft"
                    >
                      Try In-Network Demo
                    </button>
                    <button
                      type="button"
                      onClick={() => loadPreset(presets[0].description, false)}
                      className="text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--orange-deep)] px-2 py-1"
                    >
                      or fill form below
                    </button>
                  </div>
                </div>

                <div className="flex justify-center lg:justify-end">
                  <HeadspaceArt />
                </div>
              </div>
            </section>

            {/* Visual "How We Make Cases for Patients" 4-Step Strip */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                  How we build a winning case for you
                </h2>
                <span className="text-xs font-bold text-[var(--ink-muted)]">
                  4 transparent steps
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {HOW_IT_WORKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.num}
                      className="rounded-[24px] p-5 space-y-2.5 border border-black/5"
                      style={{ background: item.bg }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="grid h-10 w-10 place-items-center rounded-2xl"
                          style={{
                            background: item.iconBg,
                            color: item.iconColor,
                          }}
                        >
                          <Icon size={19} />
                        </span>
                        <span className="font-display text-sm font-black text-black/30">
                          {item.num}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Streamlined Custom Search Builder */}
            <form onSubmit={submitSearch} className="space-y-5">
              {/* Card 1: Describe + Tap Traits */}
              <section className="hs-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                      Build your own therapist search
                    </h2>
                    <p className="text-sm text-[var(--ink-soft)]">
                      Type in plain English or tap the pills below. Everything
                      stays synced.
                    </p>
                  </div>
                  {(description || totalSelectedPrefs > 0 || plan.insurer) && (
                    <button
                      type="button"
                      onClick={resetAll}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg)] px-3.5 py-1.5 text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--orange-deep)]"
                    >
                      <RotateCcw size={13} />
                      Reset
                    </button>
                  )}
                </div>

                <textarea
                  id="description"
                  rows={2}
                  value={description}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  maxLength={1200}
                  placeholder="Example: Looking for an in-person female therapist near Park Slope who treats OCD with ERP, speaks Spanish, and has evening slots. Aetna PPO."
                  className="w-full rounded-2xl border-2 border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 text-[15px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--orange)] focus:bg-white transition-colors resize-y"
                />

                {/* Active Profile Tray */}
                {totalSelectedPrefs > 0 && (
                  <div className="rounded-2xl bg-[var(--surface-warm)] border border-[#f5dfd0] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--orange-deep)]">
                        Your therapist profile ({totalSelectedPrefs})
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                        Tap any tag to remove
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {needs.location && (
                        <button
                          type="button"
                          onClick={() => setNeeds({ ...needs, location: "" })}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--orange)] px-3 py-1 text-xs font-bold text-[var(--orange-deep)]"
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
                            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[var(--border-strong)] px-3 py-1 text-xs font-bold text-[var(--ink)] hover:border-[var(--coral)] hover:text-[var(--coral)]"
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
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--sky-soft)] border border-[var(--sky)] px-3 py-1 text-xs font-bold text-[var(--sky)]"
                        >
                          <UserCheck size={12} />
                          Keeping current therapist (+10)
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Category Tabs + Tappable Pills (Zero Dropdowns) */}
                <div>
                  <div className="flex gap-2 overflow-x-auto pb-2 mb-3">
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
                          icon: Stethoscope,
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

                  <div className="rounded-2xl bg-[var(--bg)] p-4">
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
                          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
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
                                  <span className="text-sm font-extrabold flex items-center gap-1.5">
                                    {on && (
                                      <Check
                                        size={14}
                                        className="text-[var(--orange-deep)]"
                                      />
                                    )}
                                    {item}
                                  </span>
                                  <span className="text-[11px] text-[var(--ink-muted)]">
                                    {item === "In person"
                                      ? "Key SCA factor"
                                      : "Video / phone"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div>
                          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                            Schedule
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {options.availability.map((item) => {
                              const on = needs.availability.includes(item);
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() =>
                                    toggleNeed("availability", item)
                                  }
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
                          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                            Age group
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
                          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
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
                            placeholder="Search neighborhood, borough, or ZIP..."
                            className="w-full rounded-full border border-[var(--border-strong)] bg-white pl-9 pr-4 py-2 text-sm"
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
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border)]">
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
                </div>

                {/* Continuity toggle */}
                <button
                  type="button"
                  onClick={() =>
                    setNeeds({ ...needs, continuity: !needs.continuity })
                  }
                  className={`choice-card w-full !flex-row items-center justify-between gap-3 ${
                    needs.continuity ? "selected-sky" : ""
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-full ${
                        needs.continuity
                          ? "bg-[var(--sky)] text-white"
                          : "bg-[var(--bg)] text-[var(--ink-soft)]"
                      }`}
                    >
                      <UserCheck size={17} />
                    </span>
                    <div>
                      <span className="block text-sm font-extrabold text-[var(--ink)]">
                        Keeping a therapist I already see
                      </span>
                      <span className="block text-xs text-[var(--ink-muted)]">
                        Adds continuity-of-care and federal 90-day rules
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--sky-soft)] px-3 py-1 text-xs font-extrabold text-[var(--sky)]">
                    +10 pts
                  </span>
                </button>
              </section>

              {/* Card 2: Compact Insurance & State Picker */}
              <section className="hs-card p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                      Your insurance &amp; state law
                    </h2>
                    <p className="text-sm text-[var(--ink-soft)]">
                      We check your insurer&apos;s network and pull your
                      state&apos;s SCA rules.
                    </p>
                  </div>
                  {rule && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-lavender)] px-3.5 py-1 text-xs font-extrabold text-[var(--lavender)]">
                      <Scale size={13} />
                      {rule.name}: {rule.classification}
                    </span>
                  )}
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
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

                <div className="grid gap-5 lg:grid-cols-2">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                      Plan type
                    </p>
                    <div className="grid grid-cols-3 gap-2">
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
                            <span className="font-display text-base font-black">
                              {t}
                            </span>
                            <span className="text-[11px] font-bold text-[var(--orange-deep)]">
                              {PLAN_TYPE_INFO[t].tag}
                            </span>
                            <span className="text-[11px] text-[var(--ink-muted)]">
                              {PLAN_TYPE_INFO[t].hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                      Plan funding
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {FUNDING_INFO.map((f) => {
                        const on = plan.funding === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setPlan({ ...plan, funding: f.id })}
                            className={`choice-card ${on ? "selected" : ""}`}
                          >
                            <span className="text-sm font-extrabold leading-tight">
                              {f.label}
                            </span>
                            <span className="text-[11px] font-bold text-[var(--orange-deep)]">
                              {f.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] mb-2">
                    State where your plan is regulated
                  </p>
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
                      {stateSearchOpen ? "Hide all states" : "All 50 states + DC"}
                    </button>
                  </div>

                  {stateSearchOpen && (
                    <div className="mt-3 rounded-2xl bg-[var(--bg)] p-3.5 space-y-2.5 animate-pop">
                      <input
                        type="text"
                        value={stateQuery}
                        onChange={(e) => setStateQuery(e.target.value)}
                        placeholder="Search any state..."
                        className="w-full rounded-full border border-[var(--border-strong)] bg-white px-4 py-2 text-sm"
                      />
                      <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-3">
                        {filteredStates.map((s) => (
                          <button
                            key={s.code}
                            type="button"
                            onClick={() => {
                              setPlan({ ...plan, state: s.code });
                              setStateSearchOpen(false);
                            }}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                              plan.state === s.code
                                ? "border-[var(--orange)] bg-[var(--orange-soft)] text-[var(--orange-deep)]"
                                : "border-[var(--border)] bg-white hover:border-[var(--orange)]"
                            }`}
                          >
                            <span>{s.name}</span>
                            <span className="text-[10px] text-[var(--ink-muted)]">
                              {s.code}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="pt-4 border-t border-[var(--border)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span className="text-[var(--ink)]">
                        {readinessSteps.count === 4
                          ? "All set! Ready to map matches & test network gaps."
                          : `Readiness: ${readinessSteps.count} of 4 complete`}
                      </span>
                      <span className="text-[var(--ink-muted)]">
                        No sign-up needed
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        readinessSteps.hasCare,
                        readinessSteps.hasLogistics,
                        readinessSteps.hasInsurer,
                        readinessSteps.hasPlanType,
                      ].map((done, i) => (
                        <div
                          key={i}
                          className="h-2 rounded-full bg-[var(--bg)] overflow-hidden"
                        >
                          <div
                            className="h-full rounded-full bg-[var(--orange)] bar-fill"
                            style={{ width: done ? "100%" : "0%" }}
                          />
                        </div>
                      ))}
                    </div>
                    {error && (
                      <p
                        className="text-xs font-extrabold text-[var(--coral)]"
                        role="alert"
                      >
                        {error}
                      </p>
                    )}
                  </div>
                  <button type="submit" className="btn-orange shrink-0">
                    See my NYC matches
                    <ArrowRight size={17} />
                  </button>
                </div>
              </section>
            </form>
          </div>
        )}

        {/* ================= STEP 2: MAP, COSTS, HOW WE BUILD YOUR CASE & CASE LAB ================= */}
        {step === "results" && gap && (
          <div className="space-y-6 animate-pop">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <button
                  type="button"
                  onClick={() => go("describe")}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--orange-deep)] hover:underline mb-2"
                >
                  <ArrowLeft size={14} />
                  Edit needs or insurance
                </button>
                <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-[var(--ink)]">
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

            {/* Split Matches + NYC Map */}
            <section className="grid gap-5 lg:grid-cols-[0.95fr_1.15fr]">
              <div className="hs-card overflow-hidden flex flex-col">
                <div className="border-b border-[var(--border)] px-5 py-3.5 flex items-center justify-between">
                  <span className="font-display text-base font-extrabold text-[var(--ink)]">
                    Ranked by fit
                  </span>
                  <span className="text-xs font-semibold text-[var(--ink-muted)]">
                    Tap any therapist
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
                              ? "bg-[var(--orange-soft)] ring-2 ring-[var(--orange)]"
                              : "hover:bg-[var(--bg)]"
                          }`}
                        >
                          <div
                            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                              st.tone === "mint"
                                ? "bg-[var(--surface-mint)] text-[var(--mint-deep)]"
                                : st.tone === "orange"
                                  ? "bg-[var(--orange-soft)] text-[var(--orange-deep)]"
                                  : "bg-[#ece6e2] text-[var(--ink-soft)]"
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
                              <span className="truncate font-extrabold text-sm text-[var(--ink)]">
                                {provider.name}
                              </span>
                              <span className="text-xs font-bold text-[var(--ink-muted)]">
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
                              className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                                st.tone === "mint"
                                  ? "bg-[var(--surface-mint)] text-[var(--mint-deep)]"
                                  : st.tone === "orange"
                                    ? "bg-[var(--surface-sun)] text-[#8a5500]"
                                    : "bg-[#ece6e2] text-[var(--ink-soft)]"
                              }`}
                            >
                              {st.label}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="font-display block text-xl font-black text-[var(--ink)] leading-none">
                              {match.fit !== null ? `${match.fit}%` : "N/A"}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                              fit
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

              <div className="hs-card overflow-hidden flex flex-col">
                <div className="flex-1 min-h-[380px]">
                  <ProviderMap
                    matches={shown}
                    selected={active?.provider.id ?? ""}
                    onSelect={select}
                    location={needs.location}
                  />
                </div>
                <div className="border-t border-[var(--border)] bg-white px-4 py-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-bold text-[var(--ink-soft)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-[#00A878]" />
                    In network, open
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-[#F47D31]" />
                    Out of network, open
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-full bg-[#9C948D]" />
                    No opening
                  </span>
                </div>
              </div>
            </section>

            {/* Selected Therapist Cost & Fit */}
            {active && costs && benefits && (
              <section className="hs-card p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-2xl font-black text-[var(--ink)]">
                        {active.provider.name}
                      </h2>
                      <span className="rounded-full bg-[var(--bg)] px-3 py-0.5 text-xs font-extrabold text-[var(--ink-soft)]">
                        {active.provider.credential}
                      </span>
                      {sessionSavings > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-mint)] px-3 py-1 text-xs font-extrabold text-[var(--mint-deep)]">
                          <Sparkles size={13} />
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
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-soft)] bg-[var(--bg)] px-4 py-2 rounded-full">
                    <CalendarDays size={15} className="text-[var(--orange)]" />
                    {active.provider.openingDays === null
                      ? "No sample opening"
                      : `Opening in ${active.provider.openingDays} business days`}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {active.reasons.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-mint)] px-3 py-1 text-xs font-extrabold text-[var(--mint-deep)]"
                    >
                      <Check size={13} />
                      {r}
                    </span>
                  ))}
                  {active.missing.map((m) => (
                    <span
                      key={m}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)] px-3 py-1 text-xs font-bold text-[var(--ink-muted)]"
                    >
                      <Info size={13} />
                      Missing: {m}
                    </span>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {active.inNetwork ? (
                    <div className="rounded-3xl bg-[var(--surface-mint)] border-2 border-[var(--mint)] p-5 sm:col-span-3 flex items-center justify-between">
                      <div>
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--mint-deep)]">
                          Estimated in-network cost
                        </span>
                        <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                          {benefits.inNetworkCopay === null
                            ? `${benefits.inNetworkCoinsurance * 100}% sample coinsurance`
                            : "Standard in-network copay"}
                        </p>
                      </div>
                      <span className="font-display text-3xl font-black text-[var(--mint-deep)]">
                        {money(costs.network)}
                      </span>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-3xl bg-[var(--bg)] p-5">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                          Sticker fee
                        </span>
                        <div className="font-display mt-1 text-3xl font-black text-[var(--ink)]">
                          {money(costs.fee)}
                        </div>
                        <span className="text-xs text-[var(--ink-muted)]">
                          Full out-of-pocket rate
                        </span>
                      </div>
                      <div className="rounded-3xl bg-[var(--surface-warm)] p-5">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--orange-deep)]">
                          Without an SCA
                        </span>
                        <div className="font-display mt-1 text-3xl font-black text-[var(--ink)]">
                          {money(costs.withoutAgreement)}
                        </div>
                        <span className="text-xs text-[var(--ink-soft)]">
                          {benefits.outOfNetworkCovered
                            ? `${money(costs.reimbursement)} est. reimbursement`
                            : "No OON benefit assumed"}
                        </span>
                      </div>
                      <div className="rounded-3xl bg-[var(--surface-mint)] border-2 border-[var(--mint)] p-5">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--mint-deep)]">
                          With an approved SCA
                        </span>
                        <div className="font-display mt-1 text-3xl font-black text-[var(--mint-deep)]">
                          {money(costs.sca)}
                        </div>
                        <span className="text-xs font-bold text-[var(--mint-deep)]">
                          In-network cost-sharing
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {!active.inNetwork && benefits.outOfNetworkCovered && (
                  <details className="text-xs text-[var(--ink-soft)]">
                    <summary className="cursor-pointer font-extrabold text-[var(--orange-deep)]">
                      See deductible &amp; coinsurance math
                    </summary>
                    <p className="mt-1.5 leading-relaxed">
                      Illustrative example:{" "}
                      {money(benefits.outOfNetworkDeductible)} remaining
                      deductible, {money(costs.allowed)} plan allowed rate, and{" "}
                      {benefits.outOfNetworkCoinsurance * 100}% coinsurance.
                      After your deductible is met, your plan pays{" "}
                      {money(costs.reimbursementAfterDeductible)} and you pay{" "}
                      {money(costs.afterDeductible)}.
                    </p>
                  </details>
                )}
              </section>
            )}

            {/* LIVE "HOW WE ARE BUILDING YOUR CASE" BLUEPRINT */}
            {active && !active.inNetwork && casePillars.length > 0 && (
              <section className="hs-card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[var(--ink)]">
                      How we are building your case
                    </h2>
                    <p className="text-sm text-[var(--ink-soft)]">
                      Every strong Single Case Agreement connects these 4 pieces
                      of evidence.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startCase}
                    className="btn-orange !py-2.5 !px-5 !text-sm"
                  >
                    Open SCA Packet
                    <ArrowRight size={15} />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {casePillars.map((pillar) => (
                    <div
                      key={pillar.title}
                      className="rounded-3xl p-4 space-y-2 border border-black/5"
                      style={{ background: pillar.bg }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-soft)]">
                          {pillar.title}
                        </span>
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-full ${
                            pillar.ready
                              ? "bg-[var(--mint)] text-white"
                              : "bg-white/80 text-[var(--ink-muted)]"
                          }`}
                        >
                          {pillar.ready ? (
                            <Check size={13} />
                          ) : (
                            <Info size={13} />
                          )}
                        </span>
                      </div>
                      <p className="font-display text-base font-black text-[var(--ink)] leading-snug">
                        {pillar.headline}
                      </p>
                      <p className="text-xs text-[var(--ink-soft)] leading-relaxed">
                        {pillar.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Network Gap Eliminator + Case Strength Lab */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="hs-card p-6 flex flex-col justify-between space-y-5">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                        Network Gap Eliminator
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)]">
                        How the insurer&apos;s directory narrows down for you
                      </p>
                    </div>
                    {gap.listed.length > 0 && gap.usable.length === 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-mint)] px-3 py-1 text-xs font-extrabold text-[var(--mint-deep)]">
                        <Award size={13} />
                        Gap proven
                      </span>
                    )}
                  </div>

                  <div className="space-y-3.5">
                    {[
                      { label: "Listed in network", count: gap.listed.length },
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
                                className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-extrabold ${
                                  isZero
                                    ? "bg-[var(--coral-soft)] text-[var(--coral)]"
                                    : "bg-[var(--bg)] text-[var(--ink-soft)]"
                                }`}
                              >
                                {idx + 1}
                              </span>
                              {row.label}
                            </span>
                            <span
                              className={`text-sm font-extrabold ${
                                isZero
                                  ? "text-[var(--coral)]"
                                  : "text-[var(--ink)]"
                              }`}
                            >
                              {row.count}
                            </span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-[var(--bg)] overflow-hidden">
                            <div
                              className={`h-full rounded-full bar-fill ${
                                isZero
                                  ? "bg-[var(--coral)]"
                                  : "bg-[var(--orange)]"
                              }`}
                              style={{
                                width: `${Math.max(pct, isZero ? 0 : 4)}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[11px] text-[var(--ink-muted)] pt-3 border-t border-[var(--border)]">
                  Sample NYC counts. Confirm real openings and commute times
                  with your insurer before filing.
                </p>
              </section>

              {active && !active.inNetwork && experience ? (
                <section className="hs-card p-6 flex flex-col justify-between space-y-5">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                      Case Strength Lab
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Tap real-world evidence below to level up your SCA score
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
                    <RadialGauge
                      score={totalCaseScore}
                      baseScore={experience.score}
                      boostPoints={boostPoints}
                    />
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                        Base score breakdown
                      </p>
                      {experience.factors.slice(0, 4).map((f) => (
                        <div
                          key={f.label}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--bg)] px-3.5 py-2 text-xs"
                        >
                          <span className="font-bold text-[var(--ink)]">
                            {f.label}
                          </span>
                          <span
                            className={`font-extrabold ${
                              f.points > 0
                                ? "text-[var(--mint-deep)]"
                                : "text-[var(--ink-muted)]"
                            }`}
                          >
                            +{f.points}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--orange-deep)] flex items-center gap-1.5">
                      <Zap size={13} />
                      Power up your case
                    </p>
                    {POWER_UPS.map((p) => {
                      const on = boosts.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleBoost(p.id)}
                          className={`choice-card w-full !py-2.5 !px-3.5 !flex-row items-center justify-between gap-3 ${
                            on ? "selected" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${
                                on
                                  ? "border-[var(--orange)] bg-[var(--orange)] text-white"
                                  : "border-[var(--border-strong)] bg-white"
                              }`}
                            >
                              {on && <Check size={12} />}
                            </span>
                            <div>
                              <span className="block text-xs font-extrabold text-[var(--ink)]">
                                {p.title}
                              </span>
                              <span className="block text-[11px] text-[var(--ink-muted)]">
                                {p.detail}
                              </span>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-[var(--orange-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--orange-deep)]">
                            +{p.points}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[var(--ink-muted)]">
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
                      className="btn-orange !py-2.5 !px-5 !text-sm"
                    >
                      Generate SCA Packet
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </section>
              ) : (
                <section className="hs-card p-6 flex flex-col items-center justify-center text-center space-y-3 bg-[var(--surface-mint)]">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-white text-[var(--mint)] shadow-sm">
                    <CheckCircle2 size={28} />
                  </span>
                  <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                    Great news: this therapist is in network!
                  </h2>
                  <p className="text-sm text-[var(--ink-soft)] max-w-sm">
                    You do not need a Single Case Agreement here. Tap an
                    out-of-network therapist on the left to see how we build an
                    SCA case.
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
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--orange-deep)] hover:underline mb-2"
                >
                  <ArrowLeft size={14} />
                  Back to matches &amp; Case Lab
                </button>
                <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight text-[var(--ink)]">
                  Your SCA Request Packet
                </h1>
                <p className="text-sm text-[var(--ink-soft)] mt-1">
                  Review each section, check it off, then copy or print to PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={copyAll}
                  className="btn-soft"
                >
                  <Copy size={15} />
                  Copy full packet
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-orange"
                >
                  <Printer size={15} />
                  Print / Save PDF
                </button>
              </div>
            </div>

            {copyStatus && (
              <div
                role="status"
                className="no-print rounded-2xl bg-[var(--surface-mint)] border border-[var(--mint)] px-4 py-3 text-xs font-extrabold text-[var(--mint-deep)]"
              >
                {copyStatus}
              </div>
            )}

            {/* Readiness Progress + Section Tabs */}
            <section className="hs-card p-5 no-print space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm font-extrabold">
                  <span className="inline-flex items-center gap-2 text-[var(--ink)]">
                    <Trophy size={16} className="text-[var(--orange)]" />
                    {reviewedParts.length === packet.length && packet.length > 0
                      ? "All sections reviewed! Ready to export."
                      : `Packet checklist: ${reviewedParts.length} of ${packet.length} reviewed`}
                  </span>
                  <span className="text-[var(--orange-deep)]">
                    {packet.length
                      ? Math.round((reviewedParts.length / packet.length) * 100)
                      : 0}
                    %
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-[var(--bg)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--mint)] bar-fill"
                    style={{
                      width: `${
                        packet.length
                          ? (reviewedParts.length / packet.length) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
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
                            isCurrent ? "text-[#5eead4]" : "text-[var(--mint)]"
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

            {/* Editable Active Section */}
            {packet[activePacketIdx] && (
              <section className="hs-card p-6 space-y-4 no-print">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-black text-[var(--ink)]">
                      {packet[activePacketIdx].title}
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Demo draft. Replace bracketed placeholders with verified
                      info before sending.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyPart(activePacketIdx)}
                      className="choice-pill !py-1.5 !px-3.5 !text-xs"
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
                  rows={activePacketIdx === 0 ? 15 : 9}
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
                  className="w-full rounded-2xl border-2 border-[var(--border)] bg-[var(--bg)] p-4 font-mono text-[13px] leading-relaxed text-[var(--ink)] focus:border-[var(--orange)] focus:bg-white"
                />

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={activePacketIdx === 0}
                    onClick={() => setActivePacketIdx((i) => Math.max(0, i - 1))}
                    className="btn-soft !py-2 !px-4 !text-xs disabled:opacity-40"
                  >
                    <ArrowLeft size={14} />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={activePacketIdx === packet.length - 1}
                    onClick={() =>
                      setActivePacketIdx((i) =>
                        Math.min(packet.length - 1, i + 1),
                      )
                    }
                    className="btn-orange !py-2 !px-5 !text-xs disabled:opacity-40"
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

            {/* State & Federal Law Reference */}
            <section className="hs-card p-6 space-y-4 no-print">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--surface-lavender)] text-[var(--lavender)]">
                  <Scale size={19} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                    State &amp; federal laws cited in your case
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] hover:bg-[var(--orange-soft)] hover:text-[var(--orange-deep)] transition-colors"
                  >
                    {link.name}
                    <ExternalLink size={12} />
                  </a>
                ))}
              </div>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Educational information, not legal advice. Confirm current state
                law and plan terms before submitting anything.
              </p>
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border)] bg-white/70 py-5 no-print">
        <div className="shell flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <span className="font-display font-extrabold text-[var(--ink)] inline-flex items-center gap-1.5">
            <Sun size={15} className="text-[var(--orange)]" />
            Keep My Therapist
          </span>
          <span>
            Live demo only. Profiles, openings, network status, and prices are
            sample data. Nothing is sent to an insurer.
          </span>
        </div>
      </footer>
    </div>
  );
}
