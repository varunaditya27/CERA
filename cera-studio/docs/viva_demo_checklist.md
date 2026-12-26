<div align="center">

# Demo walkthrough

A three-minute offline path through CERA Studio

</div>

## Before the session

- [ ] Follow [Start the companion](../README.md) in two PowerShell terminals. Use the production build.
- [ ] Run the checks below. Confirm the three datasets report ready and the Hydro model has a local fingerprint. The first Hydro request can download a model if absent. Complete that step while connected.
- [ ] Disconnect external networking. Keep loopback available. Open [Studio](http://127.0.0.1:3001) and confirm the API connects. Use a WebGL-capable browser.

~~~powershell
$api = 'http://127.0.0.1:8001/api'
(Invoke-RestMethod "$api/molecules/status").datasets
(Invoke-RestMethod "$api/proteins/hydro_P0A9X9/structure").metadata.sha256
(Invoke-RestMethod "$api/proteins/hydro_P0A9X9/heatmap").coverage
~~~

## 0:00–0:50 · Protein Algorithm Arena

Open [Arena](http://127.0.0.1:3001/arena). Choose amylase, random and greedy. Keep seed 0, eight initial measurements, three rounds and four picks per round. Select **Run Race**, then **Step forward**. Point out the common starting score and the predictions logged before the reveal. Play to the end and switch to simple regret. It measures the gap to the best eligible score in this retrospective pool. One seed cannot establish a general winner.

## 0:50–1:40 · Structure and heatmap

Open [Hydro P0A9X9](http://127.0.0.1:3001/proteins?protein=hydro_P0A9X9). Click column 5, row C. Check that V5C appears and the camera moves to the aligned residue. Select another mapped residue on the model and show the outlined column.

The cached AlphaFold model is a prediction. pLDDT describes model confidence. The local heatmap has pool-only coverage. Green cells indicate substitutions present in the pool. A blank score is missing evidence. If WebGL is unavailable, use the heatmap controls and explain that the camera interaction requires WebGL.

## 1:40–3:00 · ESOL and chemical space

Press Ctrl+K, choose **ESOL**, then **Run Race**. Step forward once. Compare a structure, predicted logS, one standard deviation and the revealed value. Higher logS means greater water solubility. The displayed spread is not a coverage guarantee.

Switch to **Chemical Space Explorer**. Amber points mark compounds selected through this round. Hover for a preview and click to keep a selection. The two axes are unitless projections of Morgan fingerprints. They do not depict molecular conformations.

Open **Compounds**, set maximum MW to 150, enable zero Lipinski violations and open **Preview**. Close with Escape. These descriptors support inspection. Drug efficacy and safety were never measured in this replay.
