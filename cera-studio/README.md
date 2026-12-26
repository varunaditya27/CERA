# CERA Studio

A companion to CERA for inspecting protein data and replaying protein and small-molecule benchmarks on a local machine.

> **Scope and evidence.** The measurements were collected by other groups. Studio replays selection decisions over fixed pools. A run describes one dataset, budget, strategy and seed. No new experiments were performed. The results do not establish laboratory or clinical effectiveness.

## 1. Start the companion

Use two PowerShell terminals from the Studio root. This checkout has its own Python environment, Node dependencies and production build. The sibling CERA repository supplies read-only protein data. Leave any existing CERA services on ports 8000 and 3000 running. The Studio demo also works with those services offline.

**Terminal 1 — Studio API**

~~~powershell
Set-Location 'C:\Users\ravir\Desktop\projectzz\CERA\cera-studio\backend'
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001
~~~

**Terminal 2 — Studio web app**

~~~powershell
Set-Location 'C:\Users\ravir\Desktop\projectzz\CERA\cera-studio\web'
npm.cmd run start
~~~

Open [Studio](http://127.0.0.1:3001) and [API documentation](http://127.0.0.1:8001/docs). The web app uses `NEXT_PUBLIC_STUDIO_API` at build time and defaults to `http://127.0.0.1:8001`. The backend reads `CERA_ROOT` and `CERA_API_URL` from its local configuration. CERA project proxy calls can return 503 when port 8000 is offline. The original app link points to [CERA](http://127.0.0.1:3000).

## 2. Inspect a dataset

| Route | What to inspect |
| --- | --- |
| `/` | Companion modules and API connection |
| `/arena` | Shared starting pool, strategy comparison and saved protein replays |
| `/proteins` | Linked structure and substitution pool. Use `?view=structure` or `?view=heatmap` for one panel. |
| `/molecules` | Local RDKit status and available benchmarks |
| `/molecules/{id}` | Choose `esol`, `freesolv` or `lipophilicity`. Use `?view=arena`, `?view=explorer` or `?view=compounds`. |

Use Ctrl+K to switch workspaces. The Explorer highlights the union of batch picks through the playback round. Changing tabs retains the current comparison. A full reload starts a new view. Saved molecule runs remain available through `GET /api/molecules/arena/runs` and its run ID detail route.

## 3. Prepare and verify

Run from Studio before the demo. The downloader fetches missing CSVs, validates the pinned local copies and prepares versioned Morgan caches. The first download requires a connection. See the [source and licence ledger](data/SOURCES.md).

~~~powershell
Set-Location 'C:\Users\ravir\Desktop\projectzz\CERA\cera-studio\backend'
$env:OPENBLAS_NUM_THREADS = "1"
$env:OMP_NUM_THREADS = "1"
.\.venv\Scripts\python.exe -m scripts.download_molecules
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
Set-Location ..\web
npm.cmd run typecheck
npm.cmd run build
~~~

Stop the Studio web server before rebuilding. The installed environment uses RDKit 2026.09.3. Keep the CSVs, `output/molecules/caches/`, `output/structures/`, Python environment, web dependencies and production build available offline. Studio saves replays under `output/arena/` and `output/molecules/arena/`.

The molecule benchmarks maximize the numeric value of each measured property. This is a comparison rule. A larger value does not necessarily imply a better medicine. Predictions and uncertainty are recorded before each reveal. Regret and top-decile hits are retrospective comparisons with the measured pool.

See the [three-minute walkthrough](docs/viva_demo_checklist.md).
