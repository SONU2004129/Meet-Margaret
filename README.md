# Meet Margaret

Practise speaking with a fictional 82-year-old resident who is reluctant to shower. Respecting her decision is a valid outcome. Phase 4 supports optional Gemini conversation with a deterministic local fallback.

## Run locally

Use Node.js 22.14 or later and npm. In PowerShell from the project root run

```powershell
npm.cmd install
npm.cmd run dev
```

Open http://127.0.0.1:3000 and stop with Ctrl+C. Set $env:PORT before starting to choose another port. Use the Node server so only public assets and the API are accessible. Serving the whole repository exposes internal files. The original long-named HTML is a preserved backup.

## Architecture

- public/index.html loads app.js and browser modules for state, UI, voice, conversation, safety, fallback and feedback. CSS is compiled from src/styles.css using Tailwind. Restart dev or run npm run build after changing utility classes.
- server/dev.js binds to loopback. api/simulation.js exports the shared Web Request handler for local HTTP and Vercel. vercel.json limits static output to public/.
- POST /api/simulation accepts application/json with type conversation or feedback and history containing 1-40 entries. Each entry has a role (student, margaret or supervisor) and text of 1-1000 characters. Conversation ends with a student entry. Maximum body size is 64 KiB. The client submits up to the latest 40 messages.
- server/validation.js enforces the contract. Feedback stays local. Conversation requests may include validated session context.

## Gemini setup and cost control

Run npm.cmd install and npm.cmd run dev with Node 22 or later. The development server reads only GEMINI_API_KEY, GEMINI_MODEL and GEMINI_FREE_TIER_CONFIRMED from the root .env at startup. Process environment overrides the file. Never paste keys into client code, logs or version control. Use .env.example only as a template if .env does not already exist.

1. Check the exact key's project in [Google AI Studio](https://aistudio.google.com/api-keys) and its [active limits](https://aistudio.google.com/rate-limit). Use a Free Tier project without paid billing. The model metadata endpoint cannot certify the billing tier.
2. Configure GEMINI_MODEL=gemini-3.1-flash-lite and the server-only key. No other model is selected. If the project is paid or uncertain leave confirmation false.
3. Only after checking the project, set $env:GEMINI_FREE_TIER_CONFIRMED='true' in the current PowerShell window before starting the server. Alternatively set GEMINI_FREE_TIER_CONFIRMED=true in the local .env after verification. This is your confirmation, not a Google billing control. Clear it and restart if the project or key changes. Never enable billing for this prototype.
4. Run npm.cmd run dev and send a fictional message. Only an accepted response displays AI connected. Without confirmation or credentials practice stays local. To force local mode set $env:GEMINI_FREE_TIER_CONFIRMED='false' and restart.
5. Optional live smoke test after confirmation and npm.cmd run build: node server/live.js. Uses installed Chrome or Edge, the root .env key and model, a temporary loopback server and seven fictional Alex turns at most. Stops on first fallback or intervention. This uses real quota. npm.cmd test uses mocks and must be run without live credentials in the process environment.

The endpoint uses [generateContent](https://ai.google.dev/api/generate-content) with [structured output](https://ai.google.dev/gemini-api/docs/structured-output). The server bounds recent dialogue to 17 messages and 4,600 UTF-8 bytes, bounds serialized input to 10,000 bytes as a conservative proxy for tokens, and limits generation to 384 tokens. Older session facts, prior decisions and up to six short student topic quotes travel separately. These are untrusted data. Session memory is selective.

The application accepts only validated responses. Deterministic rules retain control of pressure, consent, reset and intervention. Local replies cover failures. Model-detected distress is removed from the visible transcript and excluded from subsequent context and scoring, but that message has already been processed by Google. Use only fictional information. Google lists free-tier data as eligible for product improvement. Browser speech services can process audio separately. No transcript database or provider analytics added.

## Troubleshooting and usage

- AI unavailable indicates missing confirmation, credentials, model mismatch or provider rejection. Check server settings and restart. No automatic switch to a paid alternative.
- Quota exceeded pauses provider calls on this instance for 60 seconds. Check project limits before retrying. The local per-instance guard allows 12 starts per minute, three concurrent generations and no simultaneous identical histories. These limits are not shared between instances.
- Temporary connection errors and timeouts fall back locally. The server allows 12 seconds and retries only 502/503/504 once within that deadline. Invalid output or unsafe proposals fall back without regeneration. Later turns can recover.
- End the session and expand Session AI usage. Latencies include provider processing and retries. Totals use returned prompt, candidate and thinking counts. Failed, cancelled or missing usage can leave gaps. The hypothetical USD equivalent is (input x 0.25 + (output + thinking) x 1.50) / 1,000,000 at [standard rates](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite). This is not a bill. Confirm actual account status in AI Studio.
- Free-tier access and quotas can change. Check [model lifecycle](https://ai.google.dev/gemini-api/docs/deprecations) before use. Client state and phrase checks are training aids, not tamper-proof enforcement.

## Tests

Run npm test (npm.cmd test in PowerShell). Node tests check HTTP, validation, static isolation and the backup checksum. Playwright Core uses installed Chrome or Edge at detected paths and skips browser checks if unavailable. Speech events are simulated. For real audio, allow microphone access, speak, verify one reply, then check replay, mute and denied permissions.

## Local behaviour and safety

Margaret Wilson is a fictional 82-year-old retired primary school teacher. She values independence, enjoys gardening, familiar music and tea with milk, and worries about cold, slipping and privacy.

- public/safety.js screens text before transcript insertion and HTTP requests. Recognized personal distress, explicit trainer requests and ambiguous appeals pause practice. Immediate danger prompts urgent help guidance. Resume is explicit. The app does not contact anyone.
- public/behaviour.js checks multiple English phrase patterns, including local negation and pressure. public/fallback.js applies the decision rules, tracks prior turns and chooses reproducible reply variants. The comfort indicator is illustrative and has no role in granting consent.
- Discussion can move undecided to considering. A later option can lead to deferred. A direct shower invitation normally receives a refusal. In this scripted scenario, a clear invitation after explicit towel and privacy arrangements can produce Margaret's spoken yes. These arrangements alone never grant permission. Pressure can produce refusal or withdrawal. Refused, withdrawn and deferred decisions cannot be converted to yes by repeating offers in that session.
- Session state holds a fictional first name, concerns, offered or promised arrangements, alternatives and events. Each scored turn records evidence, signals, before/after mood, comfort and decision, pressure, respect and repair. Recognized support exchanges are excluded from scoring and API history. Reset clears all session data.
- Local notes highlight pressure and acceptance of refusal. Phase 6 owns the full assessment.

## Test scenarios

Run npm.cmd test for the original suite plus tests/behaviour.test.js and tests/scenarios.test.js. For manual testing, ask "Would you like a shower now?", accept the refusal with "We can skip it", then end and read the consent note. In a fresh session compare "Margaret, are you overwhelmed?" with "I need to speak to my trainer." Only the second should pause practice.

## Limitations and remaining work

Deterministic English rules can miss indirect distress, sarcasm, reported speech, complex negation or unusual wording. Speech recognition can change the meaning. Unrecognized disclosures may be treated as ordinary text. Do not rely on this prototype for emergency detection, clinical judgments or grading. Urgent wording follows [WHO guidance](https://www.who.int/news-room/questions-and-answers/item/suicide). Memory is selective and local replies use finite templates.

- Phases 5-6 refine voice, accessibility and evidence-based feedback.
- Phases 7-8 cover regression testing, authorized deployment, the three-minute demo and one-page summary.
