# Keep My Therapist

A patient-first Demo Day prototype for finding mental health care and drafting an out-of-network access request in NYC.

## Run locally

Requires Node.js 20.9+.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Set `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` before building to use Google Maps JavaScript API in the explorer and matches. This browser key should be restricted to authorized website referrers and the Maps JavaScript API. If it is unset or fails to load, Leaflet uses OpenStreetMap tiles with attribution. The ranked list and case flow still work without tiles.

## Live walkthrough

1. Choose **I’m a patient**, continue as Leo, and select the sample **Aetna PPO** card. On the benefits page, open **Estimate your therapy costs** and adjust visits per month or session rate. Continue to **Connect MyChart (Epic)** and review the optional sample import. No credentials or actual records are collected.
2. Describe a therapist in the search box or choose **Try Leo**. Review the removable filter chips and the sample network counts. Select **Reach out for me**, fast-forward the simulated outreach, and add the log. Choose **Compare my current therapist** to review Leo’s out-of-network option and a calculator prefilled with the therapist’s sample rate.
3. Choose **See how we’d build your case**. Expand **Check the network** to show why an opening is not always an in-person opening. Expand **Write the right request** to see which plan rules apply.
4. Choose **Review request** to see or edit the packet sections. Choose **Continue to send** to open the simulated message, then **Simulate send** to start tracking it.
5. Choose **Simulate insurer shortlist**, contact the suggested offices, attach the log, and simulate resubmitting the updated request. The original complaint clock stays in place and the demo shows a separate follow-up date. Finish on **SCA Insights** to show sample outcomes by insurer and care need. No calls, emails, or insurer requests are actually sent.
6. To try a self-funded sample, go to **Insurance settings** in the workspace, change the card, and enter `UHC123456`. The New York deadline then asks you to verify rather than assuming it applies.

For the seven-minute presentation, use 3:30 for slides and 3:30 for the walkthrough. Report results against the pre-set experiment thresholds. The fixture results are not market validation.

## What is real

- `npm run data:generate` rebuilds 228 fictional profiles across five boroughs. The generator uses public NPPES taxonomy and ZIP rows as background seed when reachable. It does not publish identifiable registry records or attach invented traits to real clinicians. Offline regeneration: `npm run data:generate -- --synthetic`.
- This is not an insurer or clinical directory. Profiles, map points, openings, network status, benefits and prices are illustrative. Cases and simulated messages are stored only in the current browser. Use fictional information. There are no accounts, real calls, submissions, emails, analytics or LLM calls. The deterministic interpreter runs in the browser; its unused provider stub is selected by `NEXT_PUBLIC_INTERPRET_PROVIDER=llm` and falls back locally.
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
