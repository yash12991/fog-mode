# Winter Hacks Submission Pack — Fog Mode

> Copy-paste this directly into the WeMakeDevs submission form before **12:00 AM IST**.

---

## Project Title
**Fog Mode — Winter Train Connection Guardian**

## Tagline
Predicts winter-fog missed train connections across India, ranks backup trains, and fires proactive AWS SNS alerts before passengers get stranded.

---

## Short Writeup (Problem, Build, AWS Fit & AI Tools)

### The Problem
Every December and January, dense radiation fog across North and East India (`NDLS → CNB → PRYJ → DDU → PNBE → HWH` and `NDLS → LKO → BSB`) delays trains by **2 to 8 hours**. Passengers booking two-leg connecting journeys discover missed connections far too late — often stranded on freezing platforms at 3 AM with no clear backup train.

### What We Built
**Fog Mode** is a real-time winter-fog connection tracker built with **Next.js (TypeScript)**, a calibrated **probabilistic missed-connection engine**, and an **event-driven AWS Serverless backend**:
- **Interactive North India Fog Corridor Map:** Live visibility heatmap across 5 major trunk corridors with pulsing junction risk alerts.
- **Probabilistic Risk Engine:** Converts corridor visibility (meters) and leg distance (km) into expected delay bands, accounts for platform-change transfer penalties, and computes exact missed-connection probability using a Normal CDF model (`SAFE`, `AT RISK`, `MISSED`).
- **Live Fog Spike Simulator:** Slide visibility from `1400m` (clear) down to `40m` (zero visibility) to instantly re-evaluate every journey, flip status badges, recalculate backup buffers, and dispatch threshold-crossing alerts.
- **Top-3 Ranked Backup Connections:** Automatically ranks onward trains from the same junction sorted by viable recovery buffer, destination match, and seat outlook.
- **Real-Time Alert & Telemetry Console:** Displays emitted **Amazon SNS** alerts and live pipeline latencies (`EventBridge`, `Lambda`, `DynamoDB`, `SNS`, `API Gateway`).

### Where AWS Fits
All cloud infrastructure is defined as code in [`aws/template.yaml`](aws/template.yaml) (**AWS SAM**, targeting `ap-south-1` Mumbai):
- **Amazon EventBridge:** `rate(5 minutes)` scheduled rule triggering periodic fog risk checks.
- **AWS Lambda:** Two Node.js 20 ARM64 functions (`JourneysApiFunction` for REST endpoints and `ScheduledEvaluatorFunction` for automated evaluation).
- **Amazon DynamoDB:** Three pay-per-request tables (`journeys`, `corridors`, `alerts`).
- **Amazon SNS:** `FogAlertsTopic` for instant `WARNING` / `CRITICAL` missed-connection email/SMS notifications.
- **Amazon API Gateway (HTTP API):** CORS-enabled endpoint connecting the frontend to Lambda.
- **LocalStack + SAM Parity:** Includes [`docker-compose.yml`](docker-compose.yml) and [`aws/scripts/deploy-localstack.sh`](aws/scripts/deploy-localstack.sh) so anyone can reproduce the full AWS stack locally with zero credentials, plus an out-of-the-box local SAM parity mode.

### AI Coding Tools Used
Built with **Antigravity** (AI pair-programming assistant) for scaffolding, engine tests, UI refinement, and AWS SAM template authoring. All tests, builds, and browser E2E flows were verified locally.

---

## Demo Video Script (2 min 40 sec — YouTube Public/Unlisted)

> Remember: Judges only count features **shown in the video**. Record your screen at 1080p with clear voiceover.

| Time | What to Show on Screen | What to Say |
| --- | --- | --- |
| **0:00 – 0:20** | Dashboard at `http://localhost:3000/` | *"Every winter in North India, dense fog delays trains by hours and leaves passengers stranded on missed connections. This is **Fog Mode** — a winter-fog connection guardian powered by AWS."* |
| **0:20 – 0:55** | Click `DEL → PRYJ` corridor on the SVG map, hover over `Aarav & Meera Sharma` journey card, show the **99% Miss Risk Gauge** & delay band | *"Fog Mode tracks two-leg train journeys across 5 major corridors. Here's a trip from New Delhi to Patna transferring at Prayagraj. Given 180m dense fog and platform transfer time, our Normal CDF risk model calculates effective slack and miss probability in real time."* |
| **0:55 – 1:25** | Drag the **Live Fog Spike Simulator** slider from `Clear (1200m)` → `Extreme (70m)` | *"Watch what happens when fog rolls in: we switch from clear sky to 70m extreme fog — the corridor turns red, delay jumps, the risk gauge flips from SAFE to LIKELY MISSED, and our backup engine immediately re-ranks the top 3 onward trains with updated recovery buffers."* |
| **1:25 – 1:55** | Click **`+ Track Journey`** → add a trip → click **`Run EventBridge Check`** → scroll to **SNS Alert Dispatch Log** & **AWS Telemetry** | *"Passengers can track any two-leg journey in seconds. When risk crosses a threshold — or when our EventBridge rule fires every 5 minutes — Lambda saves state in DynamoDB and publishes a proactive alert to Amazon SNS."* |
| **1:55 – 2:25** | Open [`aws/template.yaml`](aws/template.yaml) & [`aws/src/handler.mjs`](aws/src/handler.mjs) briefly in editor | *"Everything is real AWS Infrastructure-as-Code using AWS SAM in `ap-south-1`: EventBridge, two ARM64 Lambda functions, three DynamoDB tables, API Gateway, and SNS — plus LocalStack scripts and SAM parity mode so judges can run it instantly with zero keys."* |
| **2:25 – 2:40** | Back to the clean Fog Mode dashboard | *"All unit tests and builds pass. Fog Mode turns winter travel chaos into calm, proactive rebooking. Thanks for watching!"* |

---

## Pre-Submission Checklist
- [x] Public GitHub repo with fresh commits inside the event window
- [x] `README.md` with architecture diagram, setup instructions, AWS services, and AI tool disclosure
- [x] `aws/template.yaml` + `aws/src/handler.mjs` + `docker-compose.yml` (LocalStack)
- [x] Passing unit tests (`npm test`), typecheck (`npm run typecheck`), and production build (`npm run build`)
- [ ] Record demo video (< 3 min), upload to YouTube (**Public** or **Unlisted**), test in an incognito/signed-out window
- [ ] Verify student status on AWS Builder Center (`https://bit.ly/abc-verify`)
- [ ] Submit form on `https://www.wemakedevs.org/aws/winter` before **12:00 AM IST**
