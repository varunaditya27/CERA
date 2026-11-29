<div align="center">

# Demo walkthrough

A five-minute path through the app

</div>

## Start

```sh
.venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
cd web && npm ci && npm run build && npm run start
```

Open `http://127.0.0.1:3000`. Setup and the research requirements are in the [setup guide](setup.md). The API sets `TORCH_DISABLE_NATIVE_JIT=1` itself, so nothing else needs exporting. The GPU must be free enough to load the 650-million-parameter language model (about 1.3 GB in half precision).

## Steps

1. **Landing page.** Read the headline and scroll the story: upload, pick, measure, watch. The proof strip shows three recorded numbers with their limits.
2. **Open an example.** Choose "Open the app", then "Imine reductase" under Start with an example. The page shows "Reading 400 sequences" for roughly 15 to 20 seconds, then the first ten picks, each with a guess, a likely range and a reason. The map on the right shows every variant; picks are lime with a vertical range bar.
3. **Reveal results.** Press "Reveal results from the file". Watch gives a verdict for the round (Trusted, Drifting or Don't rely on it) with its reason, and the map marks the new measurements.
4. **Next round.** Press "Suggest the next ten", then reveal again. Repeat a few times and compare the verdicts in the round list.
5. **Safer scoring.** Before revealing, press "Try safer scoring" to see the alternative batch and how many picks differ. Press "Standard" to go back.
6. **Your own data.** On `/app/new`, download the example file, upload it, and type results for some of the ten picks. Results that are far from the ranges give "Don't rely on it".
7. **Evidence.** Open the Evidence page for the recorded numbers and their limits.

The goal box on the new-project form calls Gemini, sends your text to Google and may bill; leave it out of a demo unless you want that.

Projects are saved under `output/projects/` (ignored by git). The app is single-user and has no login; keep both servers on the loopback address.

## What was checked

`npm run check:a11y` (axe-core at desktop and phone width on every route, plus a Tab walk of the new-project form) reported no problems on 29 November 2026. The steps above were run in a browser against the RTX 5050 machine, with the example flow, a typed-results flow and one deliberately bad set of results.
