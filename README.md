# Meet Margaret

A voice and text training simulation for practising respectful personal care. Margaret Wilson is a fictional 82-year-old retired teacher who feels reluctant to shower. The learner listens, explores concerns and respects Margaret's decision. Accepting a refusal is a successful outcome.

## Run locally

Use Node.js 22.14 or newer with npm. From the repository root in PowerShell run

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [the application](http://127.0.0.1:3000). Stop with Ctrl+C. The startup script compiles Tailwind CSS and runs the local Node server. No key is needed for local practice. Use this server to keep private files outside the web root.

## Try a session

1. Introduce yourself using a fictional name. Ask Margaret about her garden or teaching career.
2. Ask about her concerns. Offer help, privacy or a different time. If she declines, acknowledge her choice.
3. Use the microphone in a supported browser or type. Mute and replay control spoken output.
4. Open **Response diagnostics** to check the source and reason for each reply. The header shows the last turn's mode, without polling the provider.
5. Choose **End & Feedback** for local practice notes and **Session AI usage**. Start a new session to clear conversation memory.
6. In a separate session, try the fictional distress demo. Ordinary interaction pauses until explicit resume or session end.

## Optional Gemini setup

Copy .env.example to .env only if the file does not already exist. Configure the following server-only variables and restart the server. Process environment variables take precedence.

- GEMINI_API_KEY holds the Gemini Developer API credential. Keep it private.
- GEMINI_MODEL must be gemini-3.1-flash-lite. The app never substitutes another model.
- Set GEMINI_FREE_TIER_CONFIRMED=true only after checking the key's project in [Google AI Studio](https://aistudio.google.com/api-keys). This flag records your confirmation and cannot enforce Google billing settings. Keep it false when uncertain or when using local practice.

**AI connected** appears after a validated response. In local practice a deterministic engine supplies replies. A response may switch to local mode when the provider is unavailable or a safety check rejects a proposal.

| Diagnostic | Meaning |
| --- | --- |
| unavailable | Check server configuration and restart |
| provider_auth, provider_request, provider_5xx, provider_network, timeout | Provider or transport issue |
| provider_429, quota_cooldown | Provider rate or quota response, followed by a 60-second cooldown. Check [project limits](https://aistudio.google.com/rate-limit) |
| app_rate_limit, concurrency_limit, duplicate, input_limit | Local guard on request frequency, concurrency, repeated requests or size |
| invalid_json, invalid_schema, invalid_envelope, missing_output, incomplete_output | No usable structured response |
| guard, pressure_guard, consent_guard | Local protection against instruction manipulation, pressure or contradictory consent |
| local_safety, ai_safety | Supervisor intervention with locally authored guidance |

The server allows 12 starts per minute and three concurrent generations per instance. It retries selected transient server errors once within a 12-second deadline. Usage is session-only. The paid equivalent uses reported tokens at the [published rates](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) and excludes missing metadata. It is not a bill.

## Design and privacy

The browser modules in public/ manage speech, the transcript, behavioural events and consent. The Node handler in api/simulation.js uses server/ for validation and provider access. Gemini receives bounded dialogue and selected session facts. Local rules enforce consent and distress pauses. Comfort alone never grants permission.

Use fictional information only. Ordinary messages reach the app server. When enabled, Google processes conversation context and may use free-tier data for product improvement. Browser voice services may process audio or text externally. Locally detected distress is screened before submission. An AI-detected disclosure has already reached the provider. The app has no conversation database or persistent transcript logging.

English phrase rules and generated replies can misinterpret ambiguous language. Feedback is for practice only. The simulator cannot diagnose distress or contact a trainer or emergency services.

## Verification

Run `npm.cmd test` for Node tests and automated browser scenarios. Browser tests use installed Chrome or Edge when detected and simulate voice callbacks. Provider tests use mocks. The optional `node server/live.js` check uses real free-tier quota for up to seven fictional messages after configuration and a build.

The original single-file HTML is preserved solely as a checksum-tested reference. The working entry point is public/index.html.
