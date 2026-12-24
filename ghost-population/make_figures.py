#!/usr/bin/env python3
"""Draw the four slide figures from the outputs of ghost_population.py (offline)."""
import sys, os, json
import numpy as np, pandas as pd
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
data = sys.argv[1] if len(sys.argv) > 1 else "data"; out = sys.argv[2] if len(sys.argv) > 2 else "outputs"
BG, CARD, CREAM, MUTED, GOLD, GREEN, RED, AMB = "#0f241f", "#1a2e28", "#f2e9cf", "#9db5a8", "#e0c98a", "#4c9f70", "#e0705a", "#e8a33d"
plt.rcParams.update({"figure.facecolor": BG, "axes.facecolor": CARD, "axes.edgecolor": "#2f4a41", "text.color": CREAM, "axes.labelcolor": CREAM,
                     "xtick.color": MUTED, "ytick.color": MUTED, "axes.titlecolor": CREAM, "font.size": 10, "axes.grid": True, "grid.color": "#2f4a41", "grid.alpha": .5})
W = ["W0", "W1", "W2", "W3"]
P = pd.read_csv(f"{out}/presence_probabilities.csv"); RT = pd.read_csv(f"{out}/region_species_trends.csv")
R = pd.read_csv(f"{data}/reference_occupancy.csv")
for c in ["site_id", "species_id", "wave"]: R[c] = R[c].astype(str).str.strip().str.upper()

# Fig 1: naive vs corrected vs truth on the labelled (CAL) sites, by region
cal = P[P.set == "CAL_out_of_fold"].merge(R, on=["site_id", "species_id", "wave"], how="left")
fig, ax = plt.subplots(1, 3, figsize=(12, 3.8), sharey=True)
for a, reg in zip(ax, ["NORTH", "CENTRAL", "SOUTH"]):
    g = cal[cal.region == reg].groupby("wave")[["occupied", "p_present", "naive_detected_any"]].mean().reindex(W)
    a.plot(W, g.occupied, color=CREAM, lw=2.5, marker="o", label="Truth (reference)")
    a.plot(W, g.naive_detected_any, color=RED, lw=2, ls="--", marker="s", label="Naive: 'detected at least once'")
    a.plot(W, g.p_present, color=GREEN, lw=2.5, marker="o", label="Our corrected estimate")
    a.set_title(reg); a.set_ylim(0, 1)
ax[0].set_ylabel("Share of site-species present"); ax[0].legend(fontsize=7.5, loc="lower left", facecolor=BG, edgecolor="#2f4a41")
fig.suptitle("Labelled sites, held out: raw detections vs corrected estimate vs truth", color=GOLD, fontsize=12)
fig.tight_layout(); fig.savefig(f"{out}/fig1_naive_vs_corrected_vs_truth.png", dpi=160); plt.close(fig)

# Fig 2: change W0->W3 vs truth (region x species on labelled sites)
d = RT.dropna(subset=["truth_change_cal_sites"])
fig, ax = plt.subplots(1, 2, figsize=(9.5, 4.2), sharex=True, sharey=True)
for a, col, ttl, c in zip(ax, ["naive_change_cal_sites", "model_change_cal_sites"], ["Raw detections", "Corrected model"], [RED, GREEN]):
    a.scatter(d.truth_change_cal_sites, d[col], c=c, s=40, edgecolor=BG)
    a.plot([-.5, .4], [-.5, .4], color=CREAM, lw=1, ls=":"); a.axhline(0, color="#2f4a41"); a.axvline(0, color="#2f4a41")
    r = np.corrcoef(d.truth_change_cal_sites, d[col])[0, 1]; e = np.sqrt(((d[col] - d.truth_change_cal_sites) ** 2).mean())
    a.set_title(f"{ttl}   (corr {r:.2f}, RMSE {e:.2f})"); a.set_xlabel("True change W0→W3")
ax[0].set_ylabel("Estimated change W0→W3")
fig.suptitle("30 region × species trends on labelled sites: points on the dotted line are correct", color=GOLD, fontsize=11)
fig.tight_layout(); fig.savefig(f"{out}/fig2_trend_recovery.png", dpi=160); plt.close(fig)

# Fig 3: heatmaps of change, raw vs corrected, all sites
regs = ["NORTH", "CENTRAL", "SOUTH"]; sps = [f"SP{i:02d}" for i in range(1, 11)]
def mat(col): return np.array([[RT[(RT.region == r) & (RT.species_id == s)][col].iloc[0] for r in regs] for s in sps])
fig, ax = plt.subplots(1, 2, figsize=(8.5, 5.2))
for a, col, ttl in zip(ax, ["naive_change", "corrected_change"], ["Raw detections: change W0→W3", "Corrected: change W0→W3"]):
    m = mat(col); im = a.imshow(m, cmap="RdYlGn", vmin=-.4, vmax=.4, aspect="auto"); a.grid(False)
    a.set_xticks(range(3)); a.set_xticklabels(regs); a.set_yticks(range(10)); a.set_yticklabels(sps); a.set_title(ttl, fontsize=10)
    for i in range(10):
        for j in range(3):
            v = RT[(RT.region == regs[j]) & (RT.species_id == sps[i])].iloc[0]
            mark = "★" if (col == "corrected_change" and v.verdict == "GENUINE LOSS") else ""
            a.text(j, i, f"{m[i, j]:+.2f}{mark}", ha="center", va="center", fontsize=8, color="black")
fig.suptitle("★ = genuine loss (≥80% probability of a decline >5 points)", color=GOLD, fontsize=10)
fig.tight_layout(); fig.savefig(f"{out}/fig3_region_species_heatmap.png", dpi=160); plt.close(fig)

# Fig 4: audit selection
A = pd.read_csv(f"{out}/audit_candidates_ranked.csv"); col = {"NORTH": GREEN, "CENTRAL": AMB, "SOUTH": "#6fa8dc"}
fig, ax = plt.subplots(figsize=(8, 4.8))
for r in regs:
    s = A[(A.region == r) & ~A.selected]; ax.scatter(s.audit_cost + np.random.default_rng(1).normal(0, .04, len(s)), s.value, c=col[r], s=22, alpha=.35)
    s = A[(A.region == r) & A.selected]; ax.scatter(s.audit_cost, s.value, c=col[r], s=95, edgecolor=CREAM, lw=1.6, label=f"{r} (selected)")
ax.set_xlabel("Audit cost (resource units)"); ax.set_ylabel("Verification value (weighted uncertainty)"); ax.set_xticks([1, 2, 3, 4, 5])
ax.set_title(f"Blind sites: chosen audits use {int(A[A.selected].audit_cost.sum())} of 30 units, ≥2 per region", color=GOLD, fontsize=11)
ax.legend(facecolor=BG, edgecolor="#2f4a41", fontsize=8); fig.tight_layout(); fig.savefig(f"{out}/fig4_audit_selection.png", dpi=160); plt.close(fig)
print("figures written")
