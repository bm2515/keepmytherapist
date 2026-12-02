# Keep My Therapist

A patient-first Demo Day prototype for finding mental health care and drafting an out-of-network access request in NYC.

## Run locally

Requires Node.js 20.9+.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. The Next.js app can also build on Vercel with no secrets or paid API calls. Leaflet loads CARTO light tiles with OpenStreetMap attribution. The ranked list and case flow still work without tiles.

## Live walkthrough

1. Choose **Find OCD care** or describe a fictional patient’s needs. Confirm the parsed preferences and Aetna PPO coverage.
2. Compare the top out-of-network match with the in-network listings. Open the reimbursement calculation and show why an opening is not the same as an in-person opening.
3. Review the network-gap funnel and case strength factors. Build, edit, copy or print the request packet.
4. Use **Find anxiety support** for the in-network path. Switch funding to self-funded to show why the New York request language changes.

For the seven-minute presentation, reserve the middle three minutes for this walkthrough. Before it, show results against your pre-set experiment thresholds; after it, name what you learned and what you would test next. The fixture results are not market validation.

## What is real

- `npm run data:generate` rebuilds 228 fictional profiles across five boroughs. The generator uses public NPPES taxonomy and ZIP rows as background seed when reachable. It does not publish identifiable registry records or attach invented traits to real clinicians. Offline regeneration: `npm run data:generate -- --synthetic`.
- This is not an insurer or clinical directory. Profiles, map points, openings, network status, benefits and prices are illustrative. No accounts, insurer calls, submissions, persistence, analytics or LLM calls. The deterministic interpreter runs in the browser; its unused provider stub is selected by `NEXT_PUBLIC_INTERPRET_PROVIDER=llm` and falls back locally.
- New York's detailed branch uses 11 NYCRR §§ 38.4–38.5 and N.Y. Insurance Law §§ 4804, 3241 and 4910. The rule uses reasonable distance for an expressly requested in-person visit, not a fixed time or mileage threshold. Other state classifications come from the Maker Day 3 research deck (33 access, 15 network rules including DC, 3 no state network law) and require current plan-specific verification before generating legal assertions. Federal references are conditional.
- Case strength is a rules-based teaching aid, not insurer approval odds. No verified insurer approval data is available. Before real patient use, verify directory, benefits, applicable law, data handling, patient consent and authorization workflows.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
Find a therapist you fit with in NYC, see real costs, and build a winning single case agreement when they're out of network.
