# Fog Mode — Backend & Architecture

- **Frontend**: Next.js (App Router) + TypeScript + Tailwind CSS + Lucide icons + interactive SVG India North-Corridor Map
- **Risk & Fallback Engine**: Shared deterministic probabilistic model calculating:
  - Visibility-based delay distribution along northern winter fog corridors (Delhi–Kanpur–Prayagraj–DDU–Patna–Howrah, Delhi–Agra–Jhansi, Delhi–Lucknow–Varanasi, Delhi–Jaipur–Ahmedabad)
  - Two-leg connection transfer slack, station platform-change buffer, and missed-connection probability
  - Ranked fallback connecting trains sorted by earliest arrival & lowest fog risk
- **AWS Infrastructure (SAM / CloudFormation)**:
  - `template.yaml` deploying to `ap-south-1` (Mumbai):
    - **Amazon DynamoDB**: `FogModeJourneys` (tracked two-leg trips), `FogModeCorridors` (live corridor fog states), `FogModeAlerts` (dispatched SNS alert log)
    - **AWS Lambda**:
      - `EvaluateJourneysFn` (triggered by EventBridge every 5 min + manual API)
      - `JourneysApiFn` (CRUD tracked journeys + compute live risk + fetch fallback trains)
      - `AlertDispatcherFn` (publishes structured alerts to Amazon SNS)
    - **Amazon EventBridge**: Scheduled rule `rate(5 minutes)` simulating/polling fog telemetry
    - **Amazon SNS**: `FogModeAlertsTopic` for instant email/SMS notifications
    - **Amazon API Gateway (HTTP API)**: CORS-enabled REST endpoint
- **Dual-Mode Execution**:
  - Works seamlessly **connected to real AWS API Gateway / DynamoDB / SNS** when `AWS_API_URL` (or AWS credentials) are configured.
  - Also runs **100% locally out of the box** via Next.js API routes powered by the exact same core risk engine + persistent local JSON store + live AWS telemetry trace inspector, so any judge cloning the repo can test every single feature immediately.
