import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ClipboardList, HeartHandshake, MessageCircle } from "lucide-react";

const requestSteps = [{step:"case",label:"Evidence"},{step:"packet",label:"Review request"},{step:"send",label:"Send"},{step:"updates",label:"Track"}] as const;
export type PatientStep = typeof requestSteps[number]["step"] | "results" | "questions";

const copy:Record<PatientStep,{label:string;title:string;detail:string}> = {
  results:{label:"MATCHES",title:"Compare your therapist matches",detail:"See who fits, where they practice, and what a session might cost."},
  case:{label:"CASE EVIDENCE",title:"Build your case",detail:"See where the network falls short and what you can ask your plan to cover."},
  packet:{label:"REQUEST",title:"Review your request",detail:"Check the letter and supporting documents before deciding what to send."},
  send:{label:"SEND",title:"Send your request",detail:"Check the recipient and attachments before the simulated send."},
  updates:{label:"FOLLOW-UP",title:"Track your request",detail:"Review the response window, follow replies, and see what to do next."},
  questions:{label:"QUESTIONS",title:"Get a quick answer",detail:"Ask about the case, the cost, or what to do next."},
};

export function Landing({onPatient,onWorkspace}: {onPatient:()=>void;onWorkspace:()=>void}) {
  return <section className="benefit-landing">
    <div className="benefit-hero">
      <span className="benefit-eyebrow">FOR OUT-OF-NETWORK THERAPY</span>
      <h1 tabIndex={-1}>Find the right care.<br/>Make the <em>case for it.</em></h1>
      <p>Find a therapist who fits, see what your plan may cover, and ask for an exception if your network can’t meet your needs.</p>
      <div className="benefit-actions"><button type="button" className="button secondary" onClick={onWorkspace}>Case workspace</button>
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
  const index = requestSteps.findIndex(({step:entry}) => entry===(step==="questions" ? "updates" : step));
  const content = copy[step];
  return <div className="benefit-walkthrough">
    <header className="walkthrough-caption no-print">
      {index>=0 && <ol className="request-steps" aria-label="Request progress">{requestSteps.map(({step:entry,label},position) =>
        <li key={entry} aria-current={position===index ? "step" : undefined} data-reached={position<=index}><span>{position+1}</span>{label}</li>)}</ol>}
      <p className="benefit-kicker">{content.label}</p>
      <h1 tabIndex={-1}>{content.title}</h1>
      <p className="walkthrough-description">{content.detail}</p>
      <div className="walkthrough-nav">
        <button className="subtle" type="button" onClick={onBack}><ArrowLeft size={14}/> Back</button>
      </div>
    </header>
    <div className="desktop-step-content">{children}</div>
  </div>;
}
