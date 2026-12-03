import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ClipboardList, HeartHandshake, MessageCircle } from "lucide-react";

export const patientSteps = ["describe","review","results","case","packet","updates","questions"] as const;
export type PatientStep = typeof patientSteps[number];

const copy:Record<PatientStep,{label:string;title:string;detail:string;phone:string}> = {
  describe:{label:"GET STARTED",title:"One conversation. No account.",detail:"Start with what matters to you. A few details are enough to see where to look.",phone:"Therapy support"},
  review:{label:"BENEFITS CHECK",title:"Start with your plan.",detail:"Add your sample plan so we can compare in-network and out-of-network options.",phone:"Plan details"},
  results:{label:"ESTIMATE",title:"Know your cost before you book.",detail:"Compare therapists, see where they practice, and check what a session might cost.",phone:"Matches and costs"},
  case:{label:"YOUR OPTIONS",title:"What if your network falls short?",detail:"See which options fit, where the gaps are, and what you can ask your plan to cover.",phone:"Network access"},
  packet:{label:"REQUEST",title:"A draft you can make your own.",detail:"Review the letter and supporting documents before deciding what to send.",phone:"Request documents"},
  updates:{label:"FOLLOW-UP",title:"See what happens next.",detail:"Send a simulated request and follow replies in one conversation.",phone:"Case messages"},
  questions:{label:"ANYTIME",title:"You can just ask.",detail:"Get a plain-language answer about the case, the cost, or what you can do next.",phone:"Therapy support"},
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
    <div className="benefit-device">
      <div className="device-bar no-print"><span className="device-notch" aria-hidden="true"/>
        <div className="device-app-icon"><HeartHandshake size={15}/></div>
        <strong>{content.phone}</strong><small>Keep My Therapist · NYC demo</small>
      </div>
      <div className="device-content">{children}</div>
    </div>
  </div>;
}

export function Invitation({onStart}: {onStart:()=>void}) {
  return <section className="patient-invite">
    <p className="bubble-stamp">Today · Demo conversation</p>
    <div className="chat-bubble">Hi! Looking for a therapist? Tell us what would make care feel right for you. We can help you compare your options.</div>
    <div className="invite-link"><small>KEEP MY THERAPIST</small><strong>Find your fit</strong><p>No account or personal details needed.</p>
      <button className="button primary" type="button" onClick={onStart}>Start here <ArrowRight size={16}/></button></div>
  </section>;
}
