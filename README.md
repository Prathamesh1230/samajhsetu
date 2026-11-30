# SamajhSetu

> **Don't just explain. Make sure it's understood.**

SamajhSetu is a **working voice-first prototype** built around **one fixed fictional electricity notice** (`data/notice.json`). It explains the notice in simple Marathi or Hindi (including mixed English) and then checks by voice whether the user actually understood the three critical details (**Action, Amount, Deadline**) using a spoken **teach-back verification loop**:

**Explain → Ask → Listen → Verify → Re-explain only what was missed or wrong → Verify again.**

Built for the **Scaler x Wispr Flow Hackathon ("India Runs on Voice / Build for Bharat")** under **Public infrastructure and civic services**.

---

## Quick Start (One Command, Zero Secret Keys)

```bash
docker compose up --build
```

Open **http://localhost:3000** in **Google Chrome** or **Microsoft Edge**.

- **No API keys required.** The full core flow (speech recognition, explanation, strict verification, speech playback, Demo Mode, and type-instead fallback) runs with zero paid keys.
- When `GEMINI_API_KEY` is not set, the badge displays `AI enhancement: key not set` and the entire app works normally.

---

## How the Voice & Verification Loop Works

All facts come strictly from a single fictional source of truth: [`data/notice.json`](data/notice.json) (`₹1,280`, due `5 December 2026`, `₹50` late fee, pay before deadline).

1. **Speech Recognition** ([`src/voice/speechInput.js`](src/voice/speechInput.js)): Browser Web Speech API (`mr-IN` / `hi-IN`). Silence or speech errors politely ask the user to repeat without resetting progress or counting as a failed understanding attempt.
2. **Information Extraction & Normalization** ([`src/core/normalizer.js`](src/core/normalizer.js)): Parses Devanagari numerals, Romanized Hindi/Marathi/English numbers (`"1280"`, `"twelve eighty"`, `"barah sau assi"`, `"ek hazaar donshe ainshi"`), full dates (`"5 December"`, `"paanch December"`, `"पाच डिसेंबर"`), vague time (`"next week"`), and incomplete dates (`"5 tarikhela"`).
3. **Strict Verification** ([`src/core/verifier.js`](src/core/verifier.js)): Evaluates **Action, Amount, and Deadline** strictly against `data/notice.json` as `correct`, `incorrect`, `missing`, or `uncertain`. Incomplete/ambiguous dates (e.g. `"5 tarikhela"`) are never assumed correct; already-verified details stay verified unless changed.
4. **Teach-Back Dialog Engine** ([`src/core/dialogEngine.js`](src/core/dialogEngine.js)): Explains the notice first (never counting the initial question as a failed attempt), highlights **only** the single notice line being explained or corrected, asks one focused follow-up (e.g. asking only for the missing month), escalates gently to a trusted person or the issuing office after 2 failed attempts on the same detail, and refuses to invent facts outside `notice.json`.
5. **Speech Output** ([`src/voice/speechOutput.js`](src/voice/speechOutput.js)): Checks for optional pre-recorded audio at `public/audio/{lang}/{id}.mp3` first, then falls back to browser SpeechSynthesis (`mr-IN` for Marathi, `hi-IN` for Hindi, slow clear rate `0.88`) with an honest on-screen note whenever a fallback voice is used.

---

## Optional AI Configuration

Copy `.env.example` to `.env` and set `GEMINI_API_KEY` (never commit `.env`):

```bash
cp .env.example .env
```

- When set, the server (`/api/enhance`) optionally rephrases verified assistant replies for more natural phrasing.
- Verification of Action, Amount, and Deadline always runs deterministically in plain code — the AI layer can **never** override verification results or add facts outside `data/notice.json`.
- If the key is missing, invalid, or the service stops working, SamajhSetu continues running deterministically with zero breakage.

---

## Testing the Three Scenarios & Unit Tests

### In the App (DEMO MODE)
Click any of the three clearly labelled **DEMO MODE** buttons (testing fallback — never presented as live mic):
- **Scenario A (Correct):** Action, `₹1,280`, and `5 December` all verified → shows the **"Key details understood"** recap card with a **Try again** button.
- **Scenario B (Partial):** `"Bill bharaycha aahe, next week."` → Action turns green, Deadline turns orange and highlights alone, then guides follow-ups for deadline and amount.
- **Scenario C (Incorrect):** `₹1,820` and `10 December` → marks both incorrect, corrects from the notice line-by-line, and re-asks.

### Unit Tests (19 tests)
```bash
docker build --target builder -t samajhsetu-test .
docker run --rm samajhsetu-test npm test
```

---

## Known Browser & Voice Limitations

- **Marathi TTS voice availability:** Many Windows Chrome installations do not include a built-in `mr-IN` speech synthesis voice. SamajhSetu never silently substitutes Hindi — it displays an honest on-screen note if falling back to a Hindi voice or text-only mode. Microsoft Edge on Windows and Android Chrome often provide native `mr-IN` voices, or you can place pre-recorded `.mp3` files in `public/audio/mr/`.
- **Speech recognition browser support:** Web Speech API (`mr-IN` / `hi-IN`) works best in Google Chrome, Microsoft Edge (`http://localhost:3000`), and Android Chrome (requires HTTPS). Firefox and Safari have limited or missing recognition support. Chrome's browser STT requires internet access.
- **Text fallback & Demo Mode:** Included for accessibility and testing, not as a substitute for live voice interaction.

---

## Safety Limits & Disclaimer

- **Prototype scope:** Working prototype using **one fixed fictional electricity notice** (`DEMO-MH-2026-4091`).
- **Comprehension aid only:** Not official, legal, or financial advice. Repeating details correctly in a session does not guarantee future action.
- **Strict grounding:** Uses only `data/notice.json` as the source of facts; refuses to guess or invent missing details and suggests contacting the issuing office.
- **Privacy:** Stores no audio recordings, transcripts, or personal data.
