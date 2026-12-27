# Repository Guidelines

## Project Structure

`meet_margaret_person_centered_care_simulation.html` contains the entire simulation. The head configures Tailwind CSS and loads Inter from Google Fonts. The body contains the conversation and feedback panels. Inline JavaScript manages speech, session state, responses, and feedback. There are no separate source, asset, or test directories.

## Local Development

No installation or build step is required. Open the HTML file directly for a quick preview. For microphone testing, serve the project from the repository root with Python 3.

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Visit [the simulation](http://127.0.0.1:8000/meet_margaret_person_centered_care_simulation.html). Reload after edits and press Ctrl+C to stop the server. Internet access is needed for the hosted styles and font.

## Coding Style and Naming

Use two spaces per indentation level. Follow the existing camelCase convention for JavaScript functions and element IDs, such as `renderTranscript()` and `newSessionBtn`. Update DOM references when renaming elements. Reuse Tailwind theme colors and utilities. No formatter or linter is configured.

## Manual Testing

There is no automated test suite or coverage threshold. Run these checks in a browser and watch the console for errors.

1. Send a typed message and verify that both sides of the exchange appear once.
2. Test voice input in a supported browser. Deny microphone access and verify that typing still works.
3. Simulate a failed response request and check that `localTurnFallback()` supplies a reply.
4. Generate feedback and inspect communication, consent, and dignity. Start a new session and confirm that prior messages and feedback clear.

## Commits and Pull Requests

Git history is unavailable in this checkout. Use short, imperative commit subjects such as `Clear feedback when starting a new session`. In pull requests, describe the behavior change, link any relevant issue, list browsers and checks performed, and include screenshots for visible changes.
