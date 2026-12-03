import { BarChart3, Clock3, FileCheck2, Layers3 } from "lucide-react";
import { outcomeGroups, sampleOutcomes, summarizeOutcomes } from "../lib/insights";
import { caseDate } from "../lib/portal";

function ApprovalBreakdown({group,title}:{group:"insurer"|"need";title:string}) {
  return <section className="insights-card"><h2>{title}</h2>
    <ul className="insights-bars">{outcomeGroups(group).map(({label,rate,approved,decided}) => <li key={label}>
      <div><b>{label}</b><small>{approved} of {decided} decided</small></div>
      <div className="insights-meter" aria-hidden="true"><span style={{width:`${rate ?? 0}%`}}/></div>
      <strong>{rate===null ? "n/a" : `${rate}%`}</strong>
    </li>)}</ul>
  </section>;
}

export function ScaInsights() {
  const total = summarizeOutcomes();
  return <section className="sca-insights">
    <div className="page-heading"><span className="benefit-kicker"><BarChart3 size={15}/> NETWORK EXCEPTIONS</span>
      <h1 tabIndex={-1}>SCA Insights</h1><p>See how decisions might vary by insurer and care need once real outcomes can be collected.</p><small className="insights-sample">Sample data</small></div>
    <div className="insights-metrics">
      <div className="insights-card"><Layers3 size={21}/><strong>{sampleOutcomes.length}</strong><span>Requests tracked</span></div>
      <div className="insights-card"><FileCheck2 size={21}/><strong>{total.rate}%</strong><span>Approved · {total.approved} of {total.decided} decided</span></div>
      <div className="insights-card"><Clock3 size={21}/><strong>{total.median} days</strong><span>Median time to decision</span></div>
    </div>
    <div className="insights-breakdowns"><ApprovalBreakdown group="insurer" title="Approval by insurer"/><ApprovalBreakdown group="need" title="Approval by care need"/></div>
    <p className="fine-print insights-note">Rates and decision times exclude pending requests. These examples are not verified insurer results or odds for your case.</p>
    <section className="insights-card insights-recent"><h2>Recent outcomes</h2>
      <table><thead><tr>{["Case","Insurer","Care need","Outcome","Last update","Time to decision"].map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
        <tbody>{sampleOutcomes.slice(0,8).map(({id,insurer,need,status,date,days}) => <tr key={id}>
          <th scope="row">{id}</th><td>{insurer}</td><td>{need}</td><td><span className="insights-status" data-status={status}>{status}</span></td>
          <td>{caseDate(date)}</td><td>{days===null ? "Pending" : `${days} days`}</td>
        </tr>)}</tbody></table>
    </section>
  </section>;
}
