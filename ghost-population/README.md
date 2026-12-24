# The Ghost Population: offline analysis (Team HackHer, OOTY HACKS 2026)

**Directive:** discover what is truly disappearing, not merely what is no longer detected.

## Run it (no internet, no API key, no LLM)
```bash
pip install numpy pandas scikit-learn scipy matplotlib
python ghost_population.py --data ./data --out ./outputs      # ~15 seconds
python make_figures.py ./data ./outputs                       # 4 slide figures
```
`./data` holds the six CSVs. Fixed seed (42): same numbers every run.

## What it does (one paragraph)
Raw detections are misleading because survey effort fell after W1, and firmware F2 (W2/W3) both finds more animals
**and** raises false alarms. We learn, on the labelled CAL sites only, how likely a survey is to detect a species that is
truly present or to false-alarm when it is absent (given effort, firmware, modality, noise, rain, obstruction, time of day,
species suitability). A habitat model gives the prior and wave-to-wave survival/colonisation chances. A hidden-Markov
occupancy model combines the prior with every survey to give P(present) per site, species and wave, plus sampled
trajectories. 30 bootstrap refits of the CAL sites carry parameter uncertainty. BLIND sites are analysed with no ground truth.

## Honest validation (5-fold by site, labelled sites only, out-of-fold)
| Measure | Naive detections | Our model |
|---|---|---|
| AUC for "is the species present" | 0.74 (any detection) / 0.89 (detection rate) | **0.970** |
| Brier score (lower is better) | 0.26 / 0.29 | **0.067** |
| Trend error (RMSE, 30 region x species) | 0.193 | **0.057** |
| Trend sign correct | 53% | **87%** |
| Genuine-loss flags: precision | 39% | **75%** (at 0.5), 83% (at 0.7) |
| Calibration | n/a | predicted 60% -> observed 61% |

Robustness: AUC is 0.970 to 0.971 across five regularisation settings.

## Files
| File | Content |
|---|---|
| `presence_probabilities.csv` | P(present) for all 4,800 site x species x wave cells (BLIND: with parameter band; CAL: out-of-fold) |
| `site_species_status.csv` | Per site-species: P(genuine loss), naive flag, verdict |
| `region_species_trends.csv` | 30 region x species trends: raw vs corrected change, 90% band, verdict |
| `audit_selection.csv` | The chosen field-verification sites, with the reason for each |
| `audit_candidates_ranked.csv`, `priority_regions.csv` | Ranking behind the choice |
| `cleaning_report.json` | Every fix applied, with counts |
| `validation.json` | All validation numbers and the calibration table |
| `results.json` | Everything above, for the website page |

## Assumptions and limits (say these out loud)
* Audits go to **BLIND** sites (CAL truth is already known). Budget 30, at least 2 per region, solved exactly as an integer programme.
* The audit "value" score (conservation weight x uncertainty, plus extra where raw data and model disagree) is a heuristic
  I defined. Check: on labelled sites its uncertainty part correlates 0.73 with real error.
* Verdict thresholds (change > 5 points, probability >= 0.8) were set by judgement, not tuned.
* Accuracy is measured on CAL sites; BLIND accuracy is assumed similar if BLIND sites resemble CAL sites. This cannot be checked.
* "Naive" baseline = "detected at least once in the wave". A detection-rate baseline is also reported.
* The 90% band covers model-parameter uncertainty only, so it is blank for out-of-fold CAL cells.
* The data look synthetic; effects in real surveys will be messier.
* Surveys are treated as independent given presence. The calibration table suggests this is acceptable here.
