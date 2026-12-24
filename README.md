<div align="center">

# 🌿 EcoVerse

### Multimodal biodiversity discovery, and an honest look at what is truly disappearing

*Every sound. Every shadow. A discovery.*

![Event](https://img.shields.io/badge/OOTY%20HACKS-2026-2e7d32?style=flat-square)
![Team](https://img.shields.io/badge/Team-EverLine-c9a227?style=flat-square)
![Mission](https://img.shields.io/badge/Mission%2002-Beyond%20the%20Canopy-1b5e20?style=flat-square)
![Bonus](https://img.shields.io/badge/12th%20hour-The%20Ghost%20Population-5d4037?style=flat-square)
![Analysis](https://img.shields.io/badge/core%20analysis-fully%20offline-455a64?style=flat-square)

</div>

---

## Overview

Forests hold far more life than any species list captures, and the systems that watch them are imperfect: sensors change, effort varies, noise creeps in, and unfamiliar species get forced into familiar labels.

**EcoVerse** is one platform that addresses both sides of that problem:

| | Mission | What we built |
|---|---|---|
| 🔊📷 | **Mission 02: Beyond the Canopy** | A multimodal analyser that takes a sound, a camera-trap photo, or both, and returns a verdict with evidence: **Known**, **Unknown**, **Noise** or **Ambiguous**. It keeps working when one input is missing. |
| 👻 | **12th-hour mission: The Ghost Population** | A fully offline statistical analysis that separates **genuine species losses** from **misleading trends** caused by changing survey effort and detector firmware, then plans where to send field teams. |

> **Mission directive:** *Discover what is truly disappearing, not merely what is no longer being detected.*

## The app

The web app has five pages: **Analyser**, **How it works**, **Robustness**, **Adaption AI** and **Ghost Population**.

### Analyser: what a result contains
- **Four outcomes, never a forced label.** Familiar observations are named, unfamiliar ones are flagged for expert review, background noise is recognised as noise, and low-confidence cases are marked ambiguous.
- **Works with incomplete observations.** Upload sound, photo, or both. Switches simulate a missing photo or missing audio so you can watch the decision adapt.
- **Evidence breakdown.** Top candidate matches per input, background-noise match, the contribution of each modality, nearest reference, and notes on conflicts.
- **Plain-English explanation.** The app requests an explanation from the Adaption AI API using only the structured evidence. If the service is unavailable it shows a deterministic template explanation and labels it as such, so a result is never blank.

```mermaid
flowchart LR
    A[Sound and/or photo] --> B[Multimodal analysis]
    B --> C[Structured evidence<br/>candidates, noise match,<br/>modality contribution]
    C --> D{Verdict}
    D --> E[Known]
    D --> F[Unknown, flagged for review]
    D --> G[Noise]
    D --> H[Ambiguous]
    C --> I[Explanation<br/>Adaption AI, template fallback]
```

### Ghost Population page
Displays the results of the offline analysis in `ghost-population/`: regional overview, raw vs corrected trajectories, species × region heatmap, genuine-loss and ghost lists, validation against labelled sites, and the field-verification plan.

---

## The Ghost Population: headline results

Raw detections mislead here. Survey effort dropped from 0.72 to 0.50 of scheduled minutes after the first two waves, and a new firmware (F2, on 56% of surveys in W2 and W3) both detects more animals **and** raises false alarms. A count that goes up or down is therefore not evidence that a population did.

| Region | Raw change W0 → W3 | Corrected change | Reading |
|---|---|---|---|
| **South** | **+0.179** | −0.023 (90% CI −0.058 to +0.010) | An apparent increase that is a detection artefact |
| **Central** | −0.058 | **−0.124** (90% CI −0.161 to −0.088) | A genuine decline, understated by raw data |
| **North** | −0.101 | −0.066 (90% CI −0.104 to −0.027) | A real but smaller decline than raw data suggests |

Out of 30 region × species combinations: **10 genuine losses**, **1 genuine increase**, **5 ghost declines** and **7 ghost increases**. One striking case: ground mammal SP07 in the central region looks stable in raw data (+0.025) but has lost about a quarter of its occupancy (−0.247).

**Validated on labelled sites the model never trained on** (5-fold cross-validation by site):

| Measure | Raw detections | Our model |
|---|---|---|
| AUC for "species is present" | 0.74 / 0.89 | **0.970** |
| Brier score (lower is better) | 0.26 / 0.29 | **0.067** |
| Trend error (RMSE) | 0.193 | **0.057** |
| Trend direction correct | 53% | **87%** |
| Genuine-loss flags that were correct | 39% | **75%** |

![Raw vs corrected vs truth](ghost-population/outputs/fig1_naive_vs_corrected_vs_truth.png)

**Field verification:** 19 blind sites chosen under the 30-unit budget (north 8, south 7, central 4), solved exactly as an integer programme with at least two sites per region.

➡️ **Full method, validation and limits: [`ghost-population/README.md`](ghost-population/README.md)**

---

## Repository layout

```
.
├── README.md
├── (EcoVerse web app source)
├── ghost-population/
│   ├── README.md                  full method and validation
│   ├── ghost_population.py        complete offline analysis
│   ├── make_figures.py            slide figures
│   ├── requirements.txt
│   └── outputs/                   CSV, JSON and figures from the run
└── docs/screenshots/
```

## Run it

**Web app** (requires Node.js):
```bash
npm install
npm run dev
```
API keys are never committed. Put any keys the app needs in a local `.env.local` file, which is git-ignored.

**Ghost Population analysis** (requires Python 3.9+, no internet, no API key):
```bash
cd ghost-population
pip install -r requirements.txt
# place the six challenge CSV files in ./data
python ghost_population.py --data ./data --out ./outputs      # about 15 seconds, fixed seed
python make_figures.py ./data ./outputs
```

## Scope

Quantitative validation in this repository covers the Ghost Population analysis. The species-recognition interface is a working demonstration of the multimodal workflow and is not benchmarked on a labelled field dataset.

---

<div align="center">

**Team EverLine** · OOTY HACKS 2026 · The Summit Expedition

</div>
