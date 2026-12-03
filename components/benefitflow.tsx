import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ClipboardList, HeartHandshake, MessageCircle } from "lucide-react";

export const patientSteps = ["describe","review","results","case","packet","updates","questions"] as const;
export type PatientStep = typeof patientSteps[number];

const copy:Record<PatientStep,{label:string;title:string;detail:string}> = {
  describe:{label:"PREFERENCES",title:"Tell us what you need",detail:"A few details are enough to see where to look."},
  review:{label:"REVIEW",title:"Check your preferences",detail:"Your saved plan is already attached to this search."},
  results:{label:"MATCHES",title:"Compare your therapist matches",detail:"See who fits, where they practice, and what a session might cost."},
  case:{label:"CASE EVIDENCE",title:"Build your case",detail:"See where the network falls short and what you can ask your plan to cover."},
  packet:{label:"REQUEST",title:"Review your request",detail:"Check the letter and supporting documents before deciding what to send."},
  updates:{label:"FOLLOW-UP",title:"Track your request",detail:"Review the response window, follow replies, and see what to do next."},
  questions:{label:"QUESTIONS",title:"Get a quick answer",detail:"Ask about the case, the cost, or what to do next."},
};

export function Landing({onPatient,onWorkspace,onExplore}: {onPatient:()=>void;onWorkspace:()=>void;onExplore:()=>void}) {
  return <section className="benefit-landing">
    <div className="benefit-hero">
      <span className="benefit-eyebrow">FOR OUT-OF-NETWORK THERAPY</span>
      <h1 tabIndex={-1}>Find the right care.<br/>Make the <em>case for it.</em></h1>
      <p>Find a therapist who fits, see what your plan may cover, and ask for an exception if your network can’t meet your needs.</p>
      <div className="benefit-actions"><button type="button" className="button secondary" onClick={onWorkspace}>Case workspace</button>
           <button type="button" className="button secondary" onClick={onExplore}>Try the network explorer</button>
        <button type="button" className="button primary" onClick={onPatient}>I’m a patient <ArrowRight size={16}/></button></div>
    </div>
    <div className="benefit-how"><p>HOW IT WORKS</p><ol>
      <li><HeartHandshake size={17}/><strong>Find a therapist</strong><span>Start with what you need.</span></li>
      <li><ClipboardList size={17}/><strong>Understand your options</strong><span>Compare costs and see if your network falls short.</span></li>
      <li><MessageCircle size={17}/><strong>Track your request</strong><span>Review the draft and follow the conversation.</span></li>
    </ol></div>
  </section>;
}

export function Walkthrough({step,onBack,children}: {step:PatientStep;onBack:()=>void;children:ReactNode}) {
  const index = patientSteps.indexOf(step);
  const content = copy[step];
  return <div className="benefit-walkthrough">
    <header className="walkthrough-caption no-print">
      <p className="benefit-kicker">{content.label} <span>· {index+1} OF {patientSteps.length}</span></p>
      <h1 tabIndex={-1}>{content.title}</h1>
      <p className="walkthrough-description">{content.detail}</p>
      <div className="walkthrough-nav">
        <button className="subtle" type="button" onClick={onBack}><ArrowLeft size={14}/> Back</button>
        <ol aria-label="Patient walkthrough progress">{patientSteps.map((entry,position) =>
          <li key={entry} aria-label={copy[entry].label} aria-current={step===entry ? "step" : undefined} data-reached={position<=index}/>)}</ol>
      </div>
    </header>
    <div className="desktop-step-content">{children}</div>
  </div>;
}
