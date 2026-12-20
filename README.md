# Fog Mode — Winter Train Connection Guardian

> Built for **Winter Hacks (Bharat Builds Tour — WeMakeDevs × AWS Builder Center)**

Two-leg Indian railway journey tracker that predicts **winter-fog missed connections**, simulates corridor visibility spikes in real time, ranks **best backup connecting trains**, and dispatches proactive **Amazon SNS** alerts using an event-driven **AWS Serverless** architecture.

---

## Why Fog Mode?

Every December and January, dense radiation fog across the Indo-Gangetic plain (`NDLS → CNB → PRYJ → DDU → PNBE → HWH` and `NDLS → LKO → BSB`) pushes trains **2–8 hours behind schedule**. Passengers booking two-leg connections find out too late—often stranded at a freezing junction at 3 AM.

**Fog Mode** continuously evaluates:
- Corridor visibility → fog severity (`clear` / `light` / `moderate` / `dense` / `extreme`)
- Distance-adjusted expected delay range & volatility ($\sigma$)
- Connection transfer slack accounting for platform-change buffer
- Missed-connection probability using a calibrated Normal CDF risk model
- Ranked top-3 backup connecting trains from the same junction with recovery buffer math

---

## AWS Architecture

```
Amazon EventBridge (rate(5 minutes))
            │
            ▼
   AWS Lambda (ScheduledEvaluator)
            │
            ├──► Amazon DynamoDB (Corridors, Journeys, Alerts)
            │
            └──► Amazon SNS (FogAlertsTopic → Email / SMS)

Next.js Frontend ──► Amazon API Gateway (HTTP API) ──► AWS Lambda (JourneysApi)
```

All infrastructure is defined as code in [`aws/template.yaml`](aws/template.yaml) (**AWS SAM**, targeting `ap-south-1` Mumbai).

| AWS Service | Role in Fog Mode |
| --- | --- |
| **Amazon EventBridge** | Scheduled `rate(5 minutes)` rule to re-evaluate all tracked two-leg journeys |
| **AWS Lambda** | `JourneysApiFunction` (REST API) + `ScheduledEvaluatorFunction` (risk engine & alerts) |
| **Amazon DynamoDB** | Three pay-per-request tables (`journeys`, `corridors`, `alerts`) |
| **Amazon SNS** | Publishes threshold-crossing `WARNING` / `CRITICAL` missed-connection alerts |
| **Amazon API Gateway** | CORS-enabled HTTP API fronting the Lambda backend |
| **AWS SAM** | One-command reproducible deployment (`sam build && sam deploy --guided`) |

---

## Quick Start (Local Mode — Zero Credentials Needed)

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. Fog Mode automatically boots in **Local SAM Parity** mode using the exact same risk engine and persistent local store (`data/local-state.json`).

### Optional: Run Real AWS Services Locally via LocalStack

```bash
docker compose up -d
./aws/scripts/deploy-localstack.sh
```

This provisions real local **DynamoDB** tables, an **SNS** topic, and an **EventBridge** `rate(5 minutes)` rule on `http://localhost:4566`.

---

## Deploy Real Backend to AWS (`ap-south-1`)

Prerequisites: AWS CLI & AWS SAM CLI configured with your AWS account.

```bash
cd aws
sam build
sam deploy --guided \
  --stack-name fog-mode-winter \
  --region ap-south-1 \
  --parameter-overrides AlertEmail="you@example.com"
```

Copy the `ApiUrl` output into `.env.local` in the project root:

```bash
AWS_API_URL=https://xxxxxxxxxx.execute-api.ap-south-1.amazonaws.com
```

Restart `npm run dev` — the header badge flips to **`● AWS LIVE · ap-south-1`** and all reads/writes/alerts run directly against your DynamoDB tables, Lambda functions, EventBridge rule, and SNS topic.

---

## Running Tests & Checks

```bash
npm test          # Unit tests for fog delay & missed-connection risk engine
npm run typecheck # TypeScript strict type checking
npm run build     # Production Next.js build
```

---

## Credits & Disclosure

- **AI Coding Tools Used:** Built with Antigravity (AI pair-programming assistant).
- **Icons:** Lucide React.
- **License:** MIT.
