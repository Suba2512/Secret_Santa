# Secret Santa, Sorted

An atmospheric 3D winter kingdom for organizing private Secret Santa exchanges with constraint-respecting matching, anonymous messaging, song dedications, gift tracking, and resilient UX built for **AWS Amplify, Amazon Cognito, Amazon API Gateway, AWS Lambda (Python 3.12), and Amazon DynamoDB**, managed with **AWS SAM CLI**.

## Aesthetic & Experience

- **Midnight Opulence 3D Fantasy World** built with Three.js (`frontend/src/components/KingdomScene.tsx`): rolling snow hills, crescent moon, twinkling stars, soft aurora ribbon, six interactive glowing landmarks, and **mild drifting snowfall**.
- **Cardless atmospheric UI**: hairline antique-gold dividers, ink-underline inputs, serif display typography (`Cinzel` & `Cormorant Garamond`), and open smoked-glass chambers directly over the live 3D scene.
- **UX resilience & strict error separation**: offline/reconnection banners, request timeouts, inline field validation, loading transitions, empty states, global React Error Boundary, and a centralised error sanitiser that never exposes stack traces, AWS errors, or raw responses to end users.

## Architecture

```
React + Vite + Three.js Frontend (AWS Amplify Hosting)
        │
        ├── Auth: Amazon Cognito User Pools (SRP + JWT)
        ▼
Amazon API Gateway (HTTP API + Cognito JWT Authorizer)
        ▼
AWS Lambda (Python 3.12, single cohesive router)
        ▼
Amazon DynamoDB (single-table design + GSI1)
```

Infrastructure is defined in [`template.yaml`](template.yaml) using **AWS Serverless Application Model (AWS SAM)**.

### Single-Table DynamoDB Design

| Entity | `PK` | `SK` | `GSI1PK` / `GSI1SK` |
|---|---|---|---|
| Exchange metadata | `EXCHANGE#<id>` | `META` | — |
| Invite lookup | `INVITE#<code>` | `META` | — |
| Membership & role | `EXCHANGE#<id>` | `MEMBER#<userId>` | `USER#<userId>` / `EXCHANGE#<id>` |
| Exclusion rules | `EXCHANGE#<id>` | `EXCLUSIONS` | — |
| Private assignment | `EXCHANGE#<id>` | `ASSIGN#<giverId>` | — |
| Wishlist | `EXCHANGE#<id>` | `WISH#<userId>` | — |
| Anonymous message | `EXCHANGE#<id>` | `MSG#<iso>#<msgId>` | — |
| Song dedication | `EXCHANGE#<id>` | `SONG#<userId>` | — |
| Gift progress | `GIFT#<giftId>` | `META` | `EXCHANGE#<id>` / `GIFT#<giverId>` |

Permissions are modeled per exchange membership (`organiser` or `participant`). Full matching results are never returned to any client.

## API Endpoints

All routes require a valid Cognito JWT:

- `GET /exchanges` / `POST /exchanges`
- `GET /exchanges/{exchangeId}`
- `POST /exchanges/{exchangeId}/join` / `POST /exchanges/join-by-code`
- `GET /exchanges/{exchangeId}/participants`
- `PUT /exchanges/{exchangeId}/exclusions` (organiser only)
- `POST /exchanges/{exchangeId}/draw` (organiser only)
- `GET /exchanges/{exchangeId}/my-assignment`
- `GET /exchanges/{exchangeId}/wishlist` / `POST /exchanges/{exchangeId}/wishlist`
- `GET /messages` / `POST /messages`
- `GET /dedications` / `POST /dedications`
- `PATCH /gifts/{giftId}/status` (assigned Santa only)

## Local Development

```bash
cd frontend
npm install
npm run dev
```

By default (`VITE_AUTH_MODE=local`), the app runs in a clearly labeled **local development mode** storing data on your device so you can test every chamber immediately — including adding sample guests, setting exclusions, running the matching solver, breaking the wax seal, sending anonymous notes, dedicating a song, and updating gift stages. Local mode is strictly separated from real Cognito authentication and must not be presented as production security.

## Backend Tests

```bash
python -m unittest discover -s backend/tests -v
```

## Deploying to AWS with SAM CLI

> **Status:** `template.yaml`, Lambda code, `samconfig.toml.example`, and `amplify.yml` are ready in this repository. Live AWS deployment requires an AWS account with configured CLI credentials and `sam` CLI installed locally.

```bash
# 1. Validate and build serverless backend
sam validate
sam build

# 2. Deploy stack (creates Cognito User Pool, DynamoDB, Lambda, HTTP API)
cp samconfig.toml.example samconfig.toml
sam deploy --guided
```

Record the stack outputs (`ApiUrl`, `UserPoolId`, `UserPoolClientId`).

### Connect Frontend & Deploy to AWS Amplify Hosting

Set these environment variables in `frontend/.env` (or in AWS Amplify Console → Environment variables):

```env
VITE_AUTH_MODE=production
VITE_API_BASE_URL=<ApiUrl>
VITE_COGNITO_USER_POOL_ID=<UserPoolId>
VITE_COGNITO_CLIENT_ID=<UserPoolClientId>
VITE_AWS_REGION=ap-south-1
```

Then build locally to verify:

```bash
cd frontend
npm run build
```

Push the repository to GitHub and connect it in **AWS Amplify Hosting** — it automatically uses [`amplify.yml`](amplify.yml).

## Cleanup

To remove all AWS resources created by the SAM stack:

```bash
sam delete --stack-name secret-santa-sorted
```

## Demo Walkthrough (< 3 Minutes)

1. Arrive at the animated 3D winter kingdom under gentle snowfall.
2. Sign in or create an account.
3. Open **The Citadel** → create an exchange & add guests (plus an optional exclusion rule).
4. Seal the Secret Santa draw and watch the matching transition.
5. Open **The Sealed Vault** → break the wax seal to reveal your private match.
6. Visit **Messenger's Tower** (anonymous note) or **Starlight Conservatory** (Spotify/YouTube/Apple Music dedication).
7. Update gift progress in **Gift Chronicle**.
