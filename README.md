# EcoVerse: Multimodal Biodiversity Discovery + The Ghost Population

**Team HackHer · OOTY HACKS 2026 · The Summit Expedition · Mission 02 "Beyond the Canopy" + 12th-hour mission "The Ghost Population"**

> *Every sound. Every shadow. A discovery.*
> *What is truly disappearing, not merely what is no longer detected.*

EcoVerse is a web platform that (1) recognises wildlife from sound and camera-trap photos, flags unfamiliar observations instead of forcing a label, and still works when one input is missing, and (2) corrects misleading biodiversity trends caused by changes in survey effort and detector firmware.

| Analyser | Evidence |
|---|---|
| ![Analyser result](docs/screenshots/analyser-result.jpg) | ![Evidence](docs/screenshots/analyser-evidence.jpg) |

| Ghost Population overview | Raw vs corrected trajectory |
|---|---|
| ![Overview](docs/screenshots/ghost-overview.png) | ![Trajectory](docs/screenshots/ghost-trajectory.png) |

| Change heatmap | Genuine losses vs ghosts |
|---|---|
| ![Heatmap](docs/screenshots/ghost-heatmap.png) | ![Verdicts](docs/screenshots/ghost-verdicts.png) |

![Validation and audit plan](docs/screenshots/ghost-validation-audit.png)

---

## What it does

| Capability | Description |
|---|---|
| **Known / Unknown / Noise / Ambiguous** | Four outcomes. Unfamiliar observations are flagged for expert review, never forced into a known species. |
| **Works with missing input** | Upload sound, photo, or both. Toggles simulate a missing audio or photo input. |
| **Evidence breakdown** | Top matches per modality, background-noise match, modality contribution, nearest reference, notes and conflicts. |
| **Ghost Population analysis** | Estimates true presence probability per site, species and survey wave, separating genuine losses from detection artefacts. |
| **Field-verification planner** | Chooses audit sites under a 30-unit budget with at least two sites per region (exact integer programme). |

---

## The Ghost Population: results

Raw detections mislead: survey effort fell after the first waves, and firmware F2 (waves W2/W3) both detects more animals **and** raises false alarms.
We model detection and presence separately, using only the labelled (CAL) sites. BLIND sites are analysed with no ground truth.

**Validation: 5-fold cross-validation by site, labelled sites only, every prediction out-of-fold.**

| Measure | Raw detections | Our model |
|---|---|---|
| AUC for "species is present" | 0.74 (any detection) / 0.89 (detection rate) | **0.970** |
| Brier score (lower is better) | 0.26 / 0.29 | **0.067** |
| Trend error, RMSE (30 region × species) | 0.193 | **0.057** |
| Trend direction correct | 53% | **87%** |
| "Genuine loss" flags that were correct | 39% | **75%** at P ≥ 0.5 (83% at P ≥ 0.7) |

Calibration is close to ideal (predicted 60% → observed 61%), and AUC stays 0.970–0.971 across five regularisation settings.

**Headline findings (all 120 sites; labelled sites use out-of-fold estimates)**

* **SOUTH** looks like it is increasing in raw data (+0.18), but the corrected change is about zero (−0.02): a firmware artefact.
* **CENTRAL** is genuinely declining: raw −0.06, corrected **−0.12**.
* **SP01 and SP03** decline in all three regions.
* **SP07 in CENTRAL** looks stable in raw data (+0.03) but has a corrected change of −0.25: a hidden loss.
* **SP08 in NORTH** looks like a collapse (−0.33), but the corrected change is only −0.08.

![Raw vs corrected](ghost-population/outputs/fig1_naive_vs_corrected_vs_truth.png)
![Region × species change](ghost-population/outputs/fig3_region_species_heatmap.png)

### How the model works
1. **Clean** the six tables (duplicates, mixed boolean text, "%" scores, sentinel values, inactive-device surveys). Every fix is counted in `cleaning_report.json`.
2. **Detection model** (logistic regression): chance a survey detects a species that is present, or falsely detects one that is absent, given effort, firmware, modality, noise, rain, obstruction, time of day and species suitability.
3. **Habitat model**: prior probability of presence, plus wave-to-wave survival and colonisation.
4. **Hidden-Markov occupancy model** over the four waves, combining the prior with all surveys, with forward filtering and backward sampling of trajectories.
5. **30 bootstrap refits** of the labelled sites carry parameter uncertainty.
6. **Verdicts** ("genuine loss", "ghost decline", "ghost increase", "genuine increase") from the posterior probability of change.
7. **Audit selection** as an integer programme maximising weighted uncertainty value under the cost and per-region constraints.

### Run it offline (no internet, no API key)
```bash
cd ghost-population
pip install -r requirements.txt
# put the six challenge CSVs in ./data  (not included in this repo)
python ghost_population.py --data ./data --out ./outputs     # about 15 seconds, fixed seed
python make_figures.py ./data ./outputs
```

### Assumptions and limits
* Field audits go to **BLIND** sites, because the labelled sites already have known truth.
* The audit "value" score is a heuristic of ours. On labelled sites its uncertainty component correlates 0.73 with actual model error.
* Verdict thresholds (change > 5 points, probability ≥ 0.8) were chosen by judgement, not tuned.
* Accuracy is measured on labelled sites. Accuracy on BLIND sites cannot be measured and is assumed similar.
* The challenge data appear synthetic; real surveys will be messier.
* The 90% band reflects model-parameter uncertainty only, so it is blank for out-of-fold labelled cells.

---

## Species recognition (Mission 02)

**[CONFIRM WITH TEAM, THEN WRITE ONLY WHAT IS TRUE.]**
Describe the engine that powers the Analyser page here: which model(s) identify species from audio and photos, and how the Known/Unknown/Noise/Ambiguous decision and the "missing input" behaviour are produced.
If a separate Colab/Python prototype exists (audio and image embeddings compared to species prototypes, with open-set thresholds and unknown clustering), list it as a **prototype** and say plainly whether the live site uses it.

## Adaption AI

**[CONFIRM, THEN WRITE ONLY WHAT WORKS.]**
State exactly how Adaption AI is used and what is verified, for example: the dataset pipeline, or the explanation layer, and what happens when the API is unreachable (template fallback).
Do not describe a feature here that has not been shown working end to end.

---

## Repository layout
```
.
├── README.md
├── (EcoVerse web app source)
├── ghost-population/
│   ├── ghost_population.py        # full offline analysis
│   ├── make_figures.py
│   ├── requirements.txt
│   └── outputs/                   # CSV, JSON and figures produced by the run
└── docs/screenshots/
```

## Run the web app
**[CONFIRM FROM package.json]** Typical steps for a Vite/React app:
```bash
npm install
npm run dev
```
Do not commit API keys. Keep them in a local `.env.local` file (git-ignored) and describe the variable names here.

## Team
**HackHer**: [names]

## Acknowledgements
OOTY HACKS 2026 organisers for the challenge and datasets.

## Licence
[Choose one, e.g. MIT, and add a LICENSE file.]
