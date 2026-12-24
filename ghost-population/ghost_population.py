#!/usr/bin/env python3
"""
THE GHOST POPULATION  -  fully offline analysis (no network, no LLM, no API keys).

Question: which species are TRULY disappearing, and which only look that way because
survey effort, firmware and noise changed between waves?

Method (all fitted on CAL sites only; BLIND sites never see any ground truth):
  1. Clean the six tables and write a cleaning report.
  2. Detection model: P(detector fires | species truly present / absent, survey conditions).
  3. Habitat model: P(present | habitat, region, species) and wave-to-wave survival /
     colonisation probabilities.
  4. Hidden-Markov occupancy model over the 4 waves: combines habitat prior + every survey.
     Forward-filter / backward-sample gives P(present) and full trajectories.
  5. Parameter uncertainty by bootstrapping CAL sites.
  6. Honest validation: 5-fold cross-validation by site on CAL against baselines.
  7. Ghost vs genuine classification, uncertainty ranking, budgeted audit-site selection
     (integer programme, budget 30, >= 2 sites per region).

Usage:  python ghost_population.py --data ./data --out ./outputs
Needs:  numpy, pandas, scikit-learn, scipy, matplotlib (optional, for figures)
"""
import argparse, json, os, sys, time, warnings
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, brier_score_loss, log_loss

warnings.filterwarnings("ignore")
WAVES = ["W0", "W1", "W2", "W3"]
HAB = ["canopy_fraction", "fragmentation", "disturbance_index", "water_availability"]
EPS = 1e-4


# ----------------------------------------------------------------------------- cleaning
def load_clean(data_dir):
    rd = lambda f: pd.read_csv(os.path.join(data_dir, f))
    rep = {}
    S, SP, SV, D, H = rd("sites.csv"), rd("species.csv"), rd("surveys.csv"), rd("detector_outputs.csv"), rd("habitat_by_wave.csv")
    R = rd("reference_occupancy.csv")
    up = lambda s: s.astype(str).str.strip().str.upper()

    # sites / species / reference
    S["site_id"] = up(S.site_id); S["region"] = up(S.region)
    rep["sites_duplicates_removed"] = int(S.duplicated("site_id").sum()); S = S.drop_duplicates("site_id")
    SP["species_id"] = up(SP.species_id)
    R["site_id"] = up(R.site_id); R["species_id"] = up(R.species_id); R["wave"] = up(R.wave)
    R = R.drop_duplicates(["site_id", "species_id", "wave"])

    # surveys
    for c in ["survey_id", "site_id", "wave", "firmware"]:
        SV[c] = up(SV[c])
    SV["modality"] = SV.modality.astype(str).str.strip().str.lower()
    SV["time_of_day"] = SV.time_of_day.astype(str).str.strip().str.lower()
    rep["surveys_rows_raw"] = int(len(SV))
    rep["surveys_duplicate_ids_removed"] = int(SV.duplicated("survey_id").sum())
    SV = SV.drop_duplicates("survey_id").reset_index(drop=True)
    neg = SV.active_minutes < 0
    rep["surveys_negative_active_minutes_set_missing"] = int(neg.sum())
    SV.loc[neg, "active_minutes"] = np.nan
    SV["effort"] = (SV.active_minutes / SV.scheduled_minutes).clip(0, 1)
    rep["surveys_effort_missing_imputed"] = int(SV.effort.isna().sum())
    SV["effort_imputed"] = SV.effort.isna()
    SV["effort"] = SV.effort.fillna(SV.groupby(["modality", "wave", "firmware"]).effort.transform("median")).fillna(SV.effort.median())
    for c in ["noise_index", "obstruction_index", "rain_index"]:
        rep[f"surveys_{c}_missing_imputed"] = int(SV[c].isna().sum())
        SV[c] = SV[c].clip(0, 1)
        SV[c] = SV[c].fillna(SV.groupby("modality")[c].transform("median"))

    # detector outputs
    rep["detector_rows_raw"] = int(len(D))
    D["survey_id"] = up(D.survey_id); D["species_id"] = up(D.species_id)
    raw = D.reported_detection.astype(str).str.strip().str.lower()
    D["det"] = raw.map({"1": 1, "1.0": 1, "true": 1, "t": 1, "yes": 1, "0": 0, "0.0": 0, "false": 0, "f": 0, "no": 0})
    rep["detector_boolean_text_values_normalised"] = int(raw.isin(["true", "false", "t", "f", "yes", "no"]).sum())
    ms = D.model_score.astype(str).str.strip()
    pct = ms.str.endswith("%")
    sc = pd.to_numeric(ms.str.rstrip("%"), errors="coerce")
    D["score"] = np.where(pct, sc / 100.0, sc)
    rep["detector_percent_scores_converted"] = int(pct.sum())
    rep["detector_duplicate_rows_removed"] = int(D.duplicated(["survey_id", "species_id"]).sum())
    D = D.drop_duplicates(["survey_id", "species_id"]).reset_index(drop=True)
    neg_ev = D.event_count < 0
    rep["detector_negative_event_counts_set_missing"] = int(neg_ev.sum()); D.loc[neg_ev, "event_count"] = np.nan
    rec = D.det.isna() & D.score.notna()
    D.loc[rec, "det"] = (D.loc[rec, "score"] >= 0.5).astype(float)       # score is a near-perfect proxy for the flag
    rep["detector_flag_recovered_from_score"] = int(rec.sum())
    unmatched = ~D.survey_id.isin(SV.survey_id)
    rep["detector_rows_unmatched_to_survey_dropped"] = int(unmatched.sum()); D = D[~unmatched]
    dark = D.det.isna()
    rep["detector_rows_without_output_(inactive_device)_excluded"] = int(dark.sum())
    D = D[~dark].copy()

    # habitat
    rep["habitat_rows_raw"] = int(len(H))
    H["site_id"] = up(H.site_id); H["wave"] = up(H.wave)
    rep["habitat_duplicate_rows_removed"] = int(H.duplicated(["site_id", "wave"]).sum())
    H = H.drop_duplicates(["site_id", "wave"])
    bad = (H[HAB] < 0) | (H[HAB] > 1)
    rep["habitat_sentinel_or_out_of_range_set_missing"] = int(bad.sum().sum())
    H[HAB] = H[HAB].mask(bad)
    grid = pd.MultiIndex.from_product([S.site_id, WAVES], names=["site_id", "wave"])
    H = H.set_index(["site_id", "wave"]).reindex(grid).reset_index()
    H = H.merge(S[["site_id", "region"]], on="site_id")
    rep["habitat_missing_before_imputation"] = int(H[HAB].isna().sum().sum())
    H["t"] = H.wave.map({w: i for i, w in enumerate(WAVES)})
    H = H.sort_values(["site_id", "t"])
    for c in HAB:
        H[c] = H.groupby("site_id")[c].transform(lambda s: s.interpolate(limit_direction="both"))
        H[c] = H[c].fillna(H.groupby(["region", "wave"])[c].transform("median"))
    rep["habitat_missing_after_imputation"] = int(H[HAB].isna().sum().sum())
    for c in HAB:
        H["d_" + c] = H.groupby("site_id")[c].diff().fillna(0.0)

    # join detector + survey + species suitability
    SPi = SP.set_index("species_id")
    M = D.merge(SV, on="survey_id", how="inner")
    M["suit"] = np.where(M.modality == "audio", M.species_id.map(SPi.audio_suitability), M.species_id.map(SPi.camera_suitability))
    M["t"] = M.wave.map({w: i for i, w in enumerate(WAVES)})
    cal_sites = sorted(R.site_id.unique())
    rep["cal_sites"] = len(cal_sites); rep["blind_sites"] = int((~S.site_id.isin(cal_sites)).sum())
    rep["surveys_clean"] = int(len(SV)); rep["detector_rows_used"] = int(len(M))
    rep["dark_survey_share_by_wave"] = {w: round(float((SV[SV.wave == w].effort <= 0).mean()), 3) for w in WAVES}
    rep["mean_effort_by_wave"] = {w: round(float(SV[SV.wave == w].effort.mean()), 3) for w in WAVES}
    rep["firmware_F2_share_by_wave"] = {w: round(float((SV[SV.wave == w].firmware == "F2").mean()), 3) for w in WAVES}
    return dict(S=S, SP=SP, SV=SV, M=M, H=H, R=R, cal_sites=cal_sites, rep=rep)


# ----------------------------------------------------------------------------- features
def det_X(df):
    e = df.effort.values; s = df.suit.values
    f2 = (df.firmware == "F2").values.astype(float); au = (df.modality == "audio").values.astype(float)
    cols = [e, e ** 2, s, s * e, df.noise_index.values, df.obstruction_index.values, df.rain_index.values,
            f2, au, f2 * au, (df.time_of_day == "dawn").values.astype(float), (df.time_of_day == "night").values.astype(float),
            df.noise_index.values * e]
    for k in range(10):
        cols.append((df.species_id.values == f"SP{k + 1:02d}").astype(float))
    return np.column_stack(cols)


def build_cells(data):
    S, SP, H, R = data["S"], data["SP"], data["H"], data["R"]
    sites = list(S.site_id); species = list(SP.species_id)
    rows = []
    Hi = H.set_index(["site_id", "wave"])
    for si, s in enumerate(sites):
        for k, sp in enumerate(species):
            for t, w in enumerate(WAVES):
                rows.append((si, k, s, sp, w, t))
    C = pd.DataFrame(rows, columns=["si", "k", "site_id", "species_id", "wave", "t"])
    C = C.merge(H[["site_id", "wave"] + HAB + ["d_" + c for c in HAB]], on=["site_id", "wave"], how="left")
    C = C.merge(S[["site_id", "region", "elevation_m", "initial_isolation"]], on="site_id", how="left")
    C = C.merge(R[["site_id", "species_id", "wave", "occupied"]], on=["site_id", "species_id", "wave"], how="left")
    C = C.sort_values(["si", "k", "t"]).reset_index(drop=True)
    C["cell"] = C.si * len(species) + C.k
    return C


def prior_X(C):
    base = [C.canopy_fraction.values, C.fragmentation.values, C.disturbance_index.values, C.water_availability.values,
            C.elevation_m.values / 1000.0, C.initial_isolation.values]
    cols = list(base)
    for r in ["NORTH", "CENTRAL", "SOUTH"]:
        cols.append((C.region.values == r).astype(float))
    for k in range(10):
        oh = (C.species_id.values == f"SP{k + 1:02d}").astype(float)
        cols.append(oh)
        for b in base[:4]:
            cols.append(oh * b)
    return np.column_stack(cols)


def trans_X(C):
    cols = [C.canopy_fraction.values, C.d_canopy_fraction.values, C.disturbance_index.values, C.d_disturbance_index.values,
            C.fragmentation.values, C.d_fragmentation.values, C.water_availability.values, C.d_water_availability.values,
            C.elevation_m.values / 1000.0, C.initial_isolation.values]
    for r in ["NORTH", "CENTRAL", "SOUTH"]:
        cols.append((C.region.values == r).astype(float))
    for k in range(10):
        cols.append((C.species_id.values == f"SP{k + 1:02d}").astype(float))
    return np.column_stack(cols)


def lr(C_=1.0):
    return make_pipeline(StandardScaler(), LogisticRegression(C=C_, max_iter=2000))


# ----------------------------------------------------------------------------- model fitting
def fit_models(data, C, train_sites, boot_rng=None, hp=None):
    """Fit detection / prior / transition models on the given CAL sites (optionally bootstrap-resampled)."""
    hp = hp or {}
    M, R = data["M"], data["R"]
    sites = np.array(sorted(train_sites))
    if boot_rng is not None:
        sites = boot_rng.choice(sites, size=len(sites), replace=True)
    # sample weights from site multiplicities (bootstrap)
    wt = pd.Series(sites).value_counts()
    # --- detection
    J = M.merge(R[["site_id", "species_id", "wave", "occupied"]], on=["site_id", "species_id", "wave"], how="inner")
    J = J[J.site_id.isin(wt.index)].copy()
    J["w"] = J.site_id.map(wt).astype(float)
    models = {}
    for occ in (1, 0):
        sub = J[J.occupied == occ]
        m = lr(hp.get("C_det", 0.5))
        m.fit(det_X(sub), sub.det.values.astype(int), logisticregression__sample_weight=sub.w.values)
        models["g%d" % occ] = m
    # --- prior
    CL = C[C.site_id.isin(wt.index) & C.occupied.notna()].copy()
    CL["w"] = CL.site_id.map(wt).astype(float)
    m = lr(hp.get("C_prior", 0.15)); m.fit(prior_X(CL), CL.occupied.values.astype(int), logisticregression__sample_weight=CL.w.values)
    models["prior"] = m
    # --- transitions
    Cp = C.copy()
    prev = Cp.groupby("cell").occupied.shift(1)
    Cp["prev"] = prev
    T = Cp[(Cp.t > 0) & Cp.site_id.isin(wt.index) & Cp.occupied.notna() & Cp.prev.notna()].copy()
    T["w"] = T.site_id.map(wt).astype(float)
    for pv, name in ((1, "surv"), (0, "col")):
        sub = T[T.prev == pv]
        m = lr(hp.get("C_trans", 0.1)); m.fit(trans_X(sub), sub.occupied.values.astype(int), logisticregression__sample_weight=sub.w.values)
        models[name] = m
    return models


def emissions(models, data, C, alpha=1.0):
    """Per (cell, wave): log-likelihood of all surveys under present (L1) and absent (L0)."""
    M = data["M"]
    X = det_X(M)
    p1 = np.clip(models["g1"].predict_proba(X)[:, 1], EPS, 1 - EPS)
    p0 = np.clip(models["g0"].predict_proba(X)[:, 1], EPS, 1 - EPS)
    d = M.det.values
    l1 = d * np.log(p1) + (1 - d) * np.log(1 - p1)
    l0 = d * np.log(p0) + (1 - d) * np.log(1 - p0)
    sidx = {s: i for i, s in enumerate(data["S"].site_id)}; kidx = {s: i for i, s in enumerate(data["SP"].species_id)}
    nS, nK = len(sidx), len(kidx)
    cell = M.site_id.map(sidx).values * nK + M.species_id.map(kidx).values
    L1 = np.zeros((nS * nK, 4)); L0 = np.zeros((nS * nK, 4))
    np.add.at(L1, (cell, M.t.values), l1); np.add.at(L0, (cell, M.t.values), l0)
    return alpha * L1, alpha * L0


def hmm_inputs(models, C):
    nC = C.cell.nunique()
    Cs = C.sort_values(["cell", "t"])
    pri = models["prior"].predict_proba(prior_X(Cs))[:, 1].reshape(nC, 4)
    sv = np.clip(models["surv"].predict_proba(trans_X(Cs))[:, 1].reshape(nC, 4), 0.01, 0.99)
    co = np.clip(models["col"].predict_proba(trans_X(Cs))[:, 1].reshape(nC, 4), 0.01, 0.99)
    return np.clip(pri, 0.01, 0.99), sv, co


def hmm_posterior(pri, sv, co, L1, L0, n_draws=0, rng=None, use_prior_only_w0=True, independent=False):
    """Forward filtering; returns marginals (nC,4) and optionally FFBS draws (nC,n_draws,4)."""
    nC = pri.shape[0]
    mx = np.maximum(L1, L0)
    e1 = np.exp(L1 - mx); e0 = np.exp(L0 - mx)
    alpha = np.zeros((nC, 4, 2))
    a0 = np.stack([(1 - pri[:, 0]) * e0[:, 0], pri[:, 0] * e1[:, 0]], axis=1)
    alpha[:, 0] = a0 / a0.sum(1, keepdims=True)
    for t in range(1, 4):
        if independent:
            prior_t = np.stack([1 - pri[:, t], pri[:, t]], axis=1)
            a = prior_t * np.stack([e0[:, t], e1[:, t]], axis=1)
        else:
            prev0, prev1 = alpha[:, t - 1, 0], alpha[:, t - 1, 1]
            p1 = prev1 * sv[:, t] + prev0 * co[:, t]
            a = np.stack([(1 - p1) * e0[:, t], p1 * e1[:, t]], axis=1)
        alpha[:, t] = a / a.sum(1, keepdims=True)
    if independent:
        return alpha[:, :, 1], None
    # backward smoothing
    beta = np.ones((nC, 4, 2))
    for t in range(2, -1, -1):
        for i in (0, 1):
            tr = lambda j: (sv[:, t + 1] if i == 1 else co[:, t + 1]) if j == 1 else (1 - (sv[:, t + 1] if i == 1 else co[:, t + 1]))
            beta[:, t, i] = sum(tr(j) * np.stack([e0[:, t + 1], e1[:, t + 1]], 1)[:, j] * beta[:, t + 1, j] for j in (0, 1))
        beta[:, t] /= beta[:, t].sum(1, keepdims=True)
    g = alpha * beta; g /= g.sum(2, keepdims=True)
    marg = g[:, :, 1]
    draws = None
    if n_draws:
        rng = rng or np.random.default_rng(0)
        draws = np.zeros((nC, n_draws, 4), dtype=np.int8)
        draws[:, :, 3] = rng.random((nC, n_draws)) < alpha[:, 3, 1][:, None]
        for t in range(2, -1, -1):
            nxt = draws[:, :, t + 1]
            s_, c_ = sv[:, t + 1][:, None], co[:, t + 1][:, None]
            a1 = alpha[:, t, 1][:, None]; a0_ = alpha[:, t, 0][:, None]
            # P(z_t=1 | z_{t+1}, y<=t) ∝ alpha_t(1) * P(z_{t+1}|1)
            w1 = a1 * np.where(nxt == 1, s_, 1 - s_)
            w0 = a0_ * np.where(nxt == 1, c_, 1 - c_)
            draws[:, :, t] = rng.random((nC, n_draws)) < (w1 / (w1 + w0))
    return marg, draws


# ----------------------------------------------------------------------------- validation helpers
def calib_table(y, p, bins=(0, .05, .15, .3, .5, .7, .85, .95, 1.0001)):
    b = pd.cut(p, bins, right=False)
    t = pd.DataFrame({"y": y, "p": p, "b": b}).groupby("b", observed=True).agg(n=("y", "size"), mean_pred=("p", "mean"), observed=("y", "mean"))
    return t.round(3).reset_index().assign(b=lambda d: d.b.astype(str)).rename(columns={"b": "bin"})


def cv_run(data, C, hp, alpha, n_folds=5, seed=42, n_draws=0):
    cal = np.array(data["cal_sites"])
    gkf = GroupKFold(n_splits=n_folds)
    nC = C.cell.nunique()
    marg = np.full((nC, 4), np.nan); marg_ind = np.full((nC, 4), np.nan); pri_all = np.full((nC, 4), np.nan)
    draws = np.zeros((nC, n_draws, 4), dtype=np.int8) if n_draws else None
    rng = np.random.default_rng(seed)
    nK = data["SP"].shape[0]; sidx = {s: i for i, s in enumerate(data["S"].site_id)}
    for tr, te in gkf.split(cal, groups=cal):
        models = fit_models(data, C, cal[tr], hp=hp)
        L1, L0 = emissions(models, data, C, alpha)
        pri, sv, co = hmm_inputs(models, C)
        m, d = hmm_posterior(pri, sv, co, L1, L0, n_draws=n_draws, rng=rng)
        mi, _ = hmm_posterior(pri, sv, co, L1, L0, independent=True)
        rows = np.concatenate([np.arange(sidx[s] * nK, (sidx[s] + 1) * nK) for s in cal[te]])
        marg[rows] = m[rows]; marg_ind[rows] = mi[rows]; pri_all[rows] = pri[rows]
        if n_draws: draws[rows] = d[rows]
    return marg, marg_ind, pri_all, draws


def eval_arrays(C, marg, rows_mask=None):
    Cs = C.sort_values(["cell", "t"])
    y = Cs.occupied.values.reshape(-1, 4)
    ok = ~np.isnan(y).any(1) & ~np.isnan(marg).any(1)
    yy, pp = y[ok].ravel().astype(int), np.clip(marg[ok].ravel(), 1e-4, 1 - 1e-4)
    return dict(auc=round(roc_auc_score(yy, pp), 4), brier=round(brier_score_loss(yy, pp), 4), logloss=round(log_loss(yy, pp), 4), n=int(len(yy)))


def naive_arrays(data, C):
    """Baselines: 'detected at least once this wave' and per-survey detection rate."""
    M = data["M"]
    sidx = {s: i for i, s in enumerate(data["S"].site_id)}; kidx = {s: i for i, s in enumerate(data["SP"].species_id)}
    nK = len(kidx); nC = len(sidx) * nK
    cell = M.site_id.map(sidx).values * nK + M.species_id.map(kidx).values
    anyd = np.zeros((nC, 4)); n = np.zeros((nC, 4))
    np.add.at(anyd, (cell, M.t.values), M.det.values); np.add.at(n, (cell, M.t.values), 1)
    anyd = (anyd > 0).astype(float)
    s = np.zeros((nC, 4)); np.add.at(s, (cell, M.t.values), M.det.values)
    rate = np.where(n > 0, s / np.maximum(n, 1), 0.0)
    return anyd, rate, n


def binent(p):
    p = np.clip(p, 1e-9, 1 - 1e-9)
    return -(p * np.log2(p) + (1 - p) * np.log2(1 - p))


# ----------------------------------------------------------------------------- audit selection
def select_audits(values, costs, regions, budget=30, min_per_region=2):
    from scipy.optimize import milp, LinearConstraint, Bounds
    n = len(values)
    A = [np.array(costs, float)]; lb = [-np.inf]; ub = [budget]
    for r in sorted(set(regions)):
        A.append(np.array([1.0 if x == r else 0.0 for x in regions])); lb.append(min_per_region); ub.append(np.inf)
    res = milp(c=-np.array(values, float), constraints=LinearConstraint(np.vstack(A), lb, ub),
               integrality=np.ones(n), bounds=Bounds(0, 1))
    if not res.success:
        raise RuntimeError("Audit selection infeasible: " + res.message)
    return np.where(res.x > 0.5)[0]


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="."); ap.add_argument("--out", default="outputs")
    ap.add_argument("--boot", type=int, default=30); ap.add_argument("--draws", type=int, default=50)
    ap.add_argument("--seed", type=int, default=42); ap.add_argument("--budget", type=int, default=30)
    ap.add_argument("--min-per-region", type=int, default=2)
    ap.add_argument("--skip-cv", action="store_true")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    t0 = time.time(); rng = np.random.default_rng(a.seed)
    log = lambda *x: print(f"[{time.time() - t0:5.0f}s]", *x, flush=True)

    data = load_clean(a.data); rep = data["rep"]
    C = build_cells(data); S, SP = data["S"], data["SP"]
    nK = len(SP); nS = len(S); nC = nS * nK
    Cs = C.sort_values(["cell", "t"]).reset_index(drop=True)
    cell_site = Cs.drop_duplicates("cell").sort_values("cell")[["cell", "site_id", "species_id", "region"]].reset_index(drop=True)
    is_cal = cell_site.site_id.isin(data["cal_sites"]).values
    log("cleaned:", json.dumps({k: v for k, v in rep.items() if not isinstance(v, dict)}))

    hp = dict(C_det=0.5, C_prior=0.15, C_trans=0.1)
    alpha = 1.0
    anyd, rate, nsurv = naive_arrays(data, C)

    # ---------------- cross-validation on CAL (honest validation + tempering factor) -------------
    val = {}
    if not a.skip_cv:
        log("cross-validating (5 folds by site) ...")
        best = None
        for al in (0.6, 0.8, 1.0):
            m_, mi_, pr_, _ = cv_run(data, C, hp, al, seed=a.seed)
            ev = eval_arrays(C, m_)
            log(f"  alpha={al}: {ev}")
            if best is None or ev["logloss"] < best[1]["logloss"]:
                best = (al, ev)
        alpha = best[0]
        marg_cv, marg_ind, pri_cv, draws_cv = cv_run(data, C, hp, alpha, seed=a.seed, n_draws=a.boot * a.draws)
        val["tempering_alpha"] = alpha
        val["hmm_model"] = eval_arrays(C, marg_cv)
        val["no_temporal_model"] = eval_arrays(C, marg_ind)
        val["habitat_prior_only"] = eval_arrays(C, pri_cv)
        val["naive_any_detection"] = eval_arrays(C, np.where(np.isnan(marg_cv), np.nan, anyd))
        val["naive_detection_rate"] = eval_arrays(C, np.where(np.isnan(marg_cv), np.nan, rate))
        y = Cs.occupied.values.reshape(-1, 4); ok = ~np.isnan(y).any(1) & ~np.isnan(marg_cv).any(1)
        val["calibration"] = calib_table(y[ok].ravel(), marg_cv[ok].ravel()).to_dict("records")
        log("validation:", json.dumps({k: v for k, v in val.items() if k != "calibration"}))
    else:
        marg_cv = draws_cv = None

    # ---------------- final: bootstrap fits on all CAL, applied to every site ---------------------
    log(f"fitting {a.boot} bootstrap models on all CAL sites ...")
    D = a.boot * a.draws
    draws = np.zeros((nC, D, 4), dtype=np.int8); margs = []
    for b in range(a.boot):
        models = fit_models(data, C, data["cal_sites"], boot_rng=rng, hp=hp)
        L1, L0 = emissions(models, data, C, alpha)
        pri, sv, co = hmm_inputs(models, C)
        m, d = hmm_posterior(pri, sv, co, L1, L0, n_draws=a.draws, rng=rng)
        draws[:, b * a.draws:(b + 1) * a.draws] = d; margs.append(m)
    margs = np.array(margs)                     # (B, nC, 4)
    pm = margs.mean(0); plo = np.quantile(margs, 0.05, axis=0); phi = np.quantile(margs, 0.95, axis=0)
    # CAL cells use out-of-fold estimates (never in-sample); BLIND cells use the final bootstrap ensemble.
    # The 90% band is PARAMETER uncertainty (bootstrap); it is not defined for the out-of-fold CAL cells.
    if marg_cv is not None:
        pm[is_cal] = marg_cv[is_cal]; plo[is_cal] = np.nan; phi[is_cal] = np.nan
        draws[is_cal] = draws_cv[is_cal]
    log("posterior done")

    # ---------------- cell-level table ------------------------------------------------------------
    rows = []
    for w, t in zip(WAVES, range(4)):
        df = cell_site.copy(); df["wave"] = w
        df["p_present"] = pm[:, t].round(4); df["p_lo90_param"] = plo[:, t].round(4); df["p_hi90_param"] = phi[:, t].round(4)
        df["naive_detected_any"] = anyd[:, t].astype(int); df["surveys_with_output"] = nsurv[:, t].astype(int)
        df["set"] = np.where(is_cal, "CAL_out_of_fold", "BLIND")
        df["truth"] = Cs[Cs.t == t].sort_values("cell").occupied.values
        rows.append(df)
    cells = pd.concat(rows).sort_values(["site_id", "species_id", "wave"])
    cells.drop(columns=["truth"]).to_csv(os.path.join(a.out, "presence_probabilities.csv"), index=False)

    # ---------------- site x species loss probabilities ------------------------------------------
    p_loss = ((draws[:, :, 0] == 1) & (draws[:, :, 3] == 0)).mean(1)
    p_gain = ((draws[:, :, 0] == 0) & (draws[:, :, 3] == 1)).mean(1)
    naive_loss = ((anyd[:, 0] == 1) & (anyd[:, 3] == 0)).astype(int)
    naive_gain = ((anyd[:, 0] == 0) & (anyd[:, 3] == 1)).astype(int)
    SL = cell_site.copy()
    SL["p_present_W0"] = pm[:, 0].round(3); SL["p_present_W3"] = pm[:, 3].round(3)
    SL["p_genuine_loss"] = p_loss.round(3); SL["p_gain"] = p_gain.round(3)
    SL["naive_says_lost"] = naive_loss; SL["naive_says_gained"] = naive_gain
    SL["set"] = np.where(is_cal, "CAL_out_of_fold", "BLIND")
    SL["conservation_weight"] = SL.species_id.map(SP.set_index("species_id").conservation_weight)
    SL["verdict"] = np.select(
        [p_loss >= 0.7, (naive_loss == 1) & (p_loss < 0.3), p_gain >= 0.7, (naive_gain == 1) & (p_gain < 0.3)],
        ["GENUINE LOSS", "GHOST (looks lost, probably still there)", "GENUINE GAIN", "GHOST (looks new, probably was there)"], default="no clear change")
    SL.sort_values("p_genuine_loss", ascending=False).to_csv(os.path.join(a.out, "site_species_status.csv"), index=False)

    # validation of loss detection on CAL (OOF) against truth
    if marg_cv is not None:
        yt = Cs.occupied.values.reshape(-1, 4)
        has = ~np.isnan(yt).any(1) & is_cal
        true_loss = ((yt[:, 0] == 1) & (yt[:, 3] == 0))[has]
        v = {}
        v["true_loss_events"] = int(true_loss.sum()); v["cells_evaluated"] = int(has.sum())
        v["auc_loss_model"] = round(roc_auc_score(true_loss, p_loss[has]), 3)
        v["auc_loss_naive_flag"] = round(roc_auc_score(true_loss, naive_loss[has]), 3)
        for th in (0.5, 0.7):
            pr = p_loss[has] >= th
            v[f"loss_flag_at_{th}"] = dict(flagged=int(pr.sum()), precision=round(float(true_loss[pr].mean()), 3) if pr.sum() else None,
                                           recall=round(float(pr[true_loss].mean()), 3))
        pr = naive_loss[has] == 1
        v["naive_loss_flag"] = dict(flagged=int(pr.sum()), precision=round(float(true_loss[pr].mean()), 3), recall=round(float(pr[true_loss].mean()), 3))
        val["loss_detection_cal_oof"] = v

    # ---------------- region x species trends -----------------------------------------------------
    sp_w = SP.set_index("species_id").conservation_weight.to_dict()
    reg_rows, reg_traj = [], {}
    yt = Cs.occupied.values.reshape(-1, 4)
    for reg in sorted(S.region.unique()):
        for sp in SP.species_id:
            m_all = ((cell_site.region == reg) & (cell_site.species_id == sp)).values
            traj = draws[m_all].mean(0)                       # (D,4) regional occupancy per draw
            naive_occ = anyd[m_all].mean(0); naive_rate = rate[m_all].mean(0)
            d_corr = traj[:, 3] - traj[:, 0]
            d_naive = naive_occ[3] - naive_occ[0]
            p_dec = float((d_corr < -0.05).mean()); p_inc = float((d_corr > 0.05).mean())
            if p_dec >= 0.8: verdict = "GENUINE LOSS"
            elif p_inc >= 0.8: verdict = "GENUINE INCREASE"
            elif d_naive <= -0.05: verdict = "GHOST DECLINE (not a real loss)"
            elif d_naive >= 0.05: verdict = "GHOST INCREASE (not a real gain)"
            else: verdict = "STABLE / UNCERTAIN"
            cal_m = m_all & is_cal
            row = dict(region=reg, species_id=sp, conservation_weight=sp_w[sp], n_sites=int(m_all.sum()),
                       naive_W0=round(naive_occ[0], 3), naive_W3=round(naive_occ[3], 3), naive_change=round(d_naive, 3),
                       corrected_W0=round(traj[:, 0].mean(), 3), corrected_W3=round(traj[:, 3].mean(), 3),
                       corrected_change=round(d_corr.mean(), 3), change_lo90=round(float(np.quantile(d_corr, .05)), 3),
                       change_hi90=round(float(np.quantile(d_corr, .95)), 3), p_decline=round(p_dec, 3), p_increase=round(p_inc, 3),
                       verdict=verdict)
            if cal_m.sum() and marg_cv is not None:
                yy = yt[cal_m]; row["truth_change_cal_sites"] = round(float(yy[:, 3].mean() - yy[:, 0].mean()), 3)
                row["model_change_cal_sites"] = round(float(draws[cal_m][:, :, 3].mean() - draws[cal_m][:, :, 0].mean()), 3)
                row["naive_change_cal_sites"] = round(float(anyd[cal_m][:, 3].mean() - anyd[cal_m][:, 0].mean()), 3)
            reg_rows.append(row)
            reg_traj[(reg, sp)] = dict(corrected=[round(x, 3) for x in traj.mean(0)],
                                       lo=[round(float(x), 3) for x in np.quantile(traj, .05, axis=0)],
                                       hi=[round(float(x), 3) for x in np.quantile(traj, .95, axis=0)],
                                       naive=[round(x, 3) for x in naive_occ])
    RT = pd.DataFrame(reg_rows)
    RT.to_csv(os.path.join(a.out, "region_species_trends.csv"), index=False)
    if "truth_change_cal_sites" in RT:
        e = lambda c: float(np.sqrt(((RT[c] - RT.truth_change_cal_sites) ** 2).mean()))
        val["trend_recovery_cal_region_x_species"] = dict(
            rmse_naive=round(e("naive_change_cal_sites"), 3), rmse_model=round(e("model_change_cal_sites"), 3),
            corr_naive=round(float(np.corrcoef(RT.naive_change_cal_sites, RT.truth_change_cal_sites)[0, 1]), 3),
            corr_model=round(float(np.corrcoef(RT.model_change_cal_sites, RT.truth_change_cal_sites)[0, 1]), 3),
            sign_agree_naive=round(float((np.sign(RT.naive_change_cal_sites) == np.sign(RT.truth_change_cal_sites)).mean()), 3),
            sign_agree_model=round(float((np.sign(RT.model_change_cal_sites) == np.sign(RT.truth_change_cal_sites)).mean()), 3))

    if "truth_change_cal_sites" in RT:
        cls = lambda x: np.where(x <= -0.05, "loss", np.where(x >= 0.05, "gain", "stable"))
        tc, mc, nc = cls(RT.truth_change_cal_sites), cls(RT.model_change_cal_sites), cls(RT.naive_change_cal_sites)
        ghost_candidates = (RT.naive_change_cal_sites <= -0.05) & (tc != "loss")
        ghost_inc = (RT.naive_change_cal_sites >= 0.05) & (tc != "gain")
        val["verdict_accuracy_cal_region_x_species"] = dict(
            n=int(len(RT)), three_class_accuracy_naive=round(float((nc == tc).mean()), 3), three_class_accuracy_model=round(float((mc == tc).mean()), 3),
            naive_declines_that_were_not_real=int(ghost_candidates.sum()),
            of_those_model_correctly_says_not_a_loss=int((mc[ghost_candidates.values] != "loss").sum()),
            naive_increases_that_were_not_real=int(ghost_inc.sum()),
            of_those_model_correctly_says_not_a_gain=int((mc[ghost_inc.values] != "gain").sum()))

    # region-level summaries (all species, conservation weighted)
    reg_sum = []
    for reg in sorted(S.region.unique()):
        m_all = (cell_site.region == reg).values
        wts = cell_site.species_id[m_all].map(sp_w).values
        traj = (draws[m_all] * wts[:, None, None]).sum(0) / wts.sum()
        d = traj[:, 3] - traj[:, 0]
        nv = (anyd[m_all] * wts[:, None]).sum(0) / wts.sum()
        reg_sum.append(dict(region=reg, naive_change=round(float(nv[3] - nv[0]), 3), corrected_change=round(float(d.mean()), 3),
                            lo90=round(float(np.quantile(d, .05)), 3), hi90=round(float(np.quantile(d, .95)), 3),
                            p_decline=round(float((d < -0.02).mean()), 3),
                            expected_genuine_site_species_losses=round(float(p_loss[m_all].sum()), 1)))

    # ---------------- audit selection among BLIND sites ------------------------------------------
    blind = ~is_cal
    w_arr = cell_site.species_id.map(sp_w).values.astype(float)
    val_cell = w_arr * 0.5 * (binent(pm[:, 3]) + binent(p_loss))
    # extra value where the raw data and the model disagree (a ghost or a hidden loss)
    disagree = np.abs(naive_loss - p_loss) * (naive_loss + (p_loss > 0.3)).clip(0, 1)
    val_cell = val_cell + 0.5 * w_arr * disagree
    sv_ = pd.DataFrame({"site_id": cell_site.site_id, "value": val_cell, "exp_loss": p_loss * w_arr}).groupby("site_id").sum().reset_index()
    sv_ = sv_.merge(S[["site_id", "region", "audit_cost", "elevation_m"]], on="site_id")
    cand = sv_[sv_.site_id.isin(S.site_id[~S.site_id.isin(data["cal_sites"])])].reset_index(drop=True)
    pick = select_audits(cand.value.values, cand.audit_cost.values, cand.region.values, a.budget, a.min_per_region)
    cand["selected"] = False; cand.loc[pick, "selected"] = True
    AU = cand.sort_values("value", ascending=False)
    AU.to_csv(os.path.join(a.out, "audit_candidates_ranked.csv"), index=False)
    chosen = cand[cand.selected].sort_values("value", ascending=False)
    # why-explanation per chosen site: top species driving the value
    why = []
    for _, r_ in chosen.iterrows():
        mm = (cell_site.site_id == r_.site_id).values
        idx = np.where(mm)[0]
        top = sorted(idx, key=lambda i: -val_cell[i])[:3]
        why.append("; ".join(f"{cell_site.species_id[i]} (P_present_W3={pm[i, 3]:.2f}, P_loss={p_loss[i]:.2f}, naive_lost={int(naive_loss[i])})" for i in top))
    chosen = chosen.assign(why=why)
    chosen.to_csv(os.path.join(a.out, "audit_selection.csv"), index=False)
    rnd = []
    for _ in range(500):   # random feasible baseline for context
        try:
            order = rng.permutation(len(cand)); tot = 0; sel = []
            for r in sorted(cand.region.unique()):
                for i in [j for j in order if cand.region[j] == r][:a.min_per_region]:
                    sel.append(i); tot += cand.audit_cost[i]
            if tot > a.budget: continue
            for i in order:
                if i in sel: continue
                if tot + cand.audit_cost[i] <= a.budget: sel.append(i); tot += cand.audit_cost[i]
            rnd.append(cand.value[sel].sum())
        except Exception:
            pass
    audit = dict(budget=a.budget, cost_used=int(chosen.audit_cost.sum()), n_sites=int(len(chosen)),
                 per_region={k: int(v) for k, v in chosen.region.value_counts().items()},
                 value_selected=round(float(chosen.value.sum()), 2),
                 value_random_feasible_mean=round(float(np.mean(rnd)), 2) if rnd else None,
                 value_cheapest_first=round(float(cand.sort_values("audit_cost").head(int(a.budget / cand.audit_cost.mean())).value.sum()), 2),
                 constraint_ok=bool(chosen.audit_cost.sum() <= a.budget and all(chosen.region.value_counts() >= a.min_per_region)))

    # does the uncertainty / value ranking actually point at the sites where the model is least reliable? (CAL check)
    if marg_cv is not None:
        err = np.abs(np.nan_to_num(marg_cv[:, 3]) - np.nan_to_num(yt[:, 3]))
        ent = binent(marg_cv[:, 3])
        ok = is_cal & ~np.isnan(yt[:, 3])
        val["uncertainty_vs_error_cal_oof"] = dict(corr_entropy_abs_error=round(float(np.corrcoef(ent[ok], err[ok])[0, 1]), 3),
                                                      mean_abs_error_top_third_entropy=round(float(err[ok][ent[ok] >= np.quantile(ent[ok], 2 / 3)].mean()), 3),
                                                      mean_abs_error_bottom_third_entropy=round(float(err[ok][ent[ok] <= np.quantile(ent[ok], 1 / 3)].mean()), 3))

    # priority regions: expected value of verification per region (BLIND)
    prio = (cand.groupby("region").agg(total_value=("value", "sum"), top5_value=("value", lambda s: s.nlargest(5).sum()),
                                       exp_weighted_losses=("exp_loss", "sum")).reset_index().sort_values("total_value", ascending=False))
    prio.to_csv(os.path.join(a.out, "priority_regions.csv"), index=False)

    # ---------------- detection-bias evidence (for the story) -------------------------------------
    full = fit_models(data, C, data["cal_sites"], hp=hp)
    probe = []
    for w, fw, eff in [("W0", "F1", .72), ("W3", "F1", .42), ("W3", "F2", .42)]:
        for mod in ("audio", "camera"):
            df = pd.DataFrame(dict(effort=[eff], suit=[0.5], noise_index=[.4], obstruction_index=[.3], rain_index=[.3], firmware=[fw],
                                   modality=[mod], time_of_day=["day"], species_id=["SP01"]))
            X = det_X(df)
            probe.append(dict(scenario=f"{w} {fw} effort={eff} {mod}", p_detect_if_present=round(float(full["g1"].predict_proba(X)[0, 1]), 3),
                              p_false_alarm_if_absent=round(float(full["g0"].predict_proba(X)[0, 1]), 3)))
    bias = dict(detection_probe=probe, **{k: v for k, v in rep.items() if isinstance(v, dict)})

    # ---------------- results.json for the website ------------------------------------------------
    results = dict(
        generated_by="ghost_population.py (offline)", seed=a.seed, bootstrap_models=a.boot, draws_per_model=a.draws,
        cleaning_report={k: v for k, v in rep.items()}, validation=val, detection_bias=bias,
        region_summary=reg_sum,
        region_species=[dict(r, trajectory=reg_traj[(r["region"], r["species_id"])]) for r in RT.to_dict("records")],
        species=SP.to_dict("records"),
        top_genuine_losses_blind=SL[(SL.set == "BLIND")].sort_values("p_genuine_loss", ascending=False).head(25).to_dict("records"),
        top_ghosts_blind=SL[(SL.set == "BLIND") & SL.verdict.str.startswith("GHOST")].sort_values("p_genuine_loss").head(25).to_dict("records"),
        audit=dict(summary=audit, selected=chosen.drop(columns=["selected"]).round(3).to_dict("records")),
        priority_regions=prio.round(3).to_dict("records"))
    with open(os.path.join(a.out, "results.json"), "w") as f:
        json.dump(results, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    with open(os.path.join(a.out, "cleaning_report.json"), "w") as f:
        json.dump(rep, f, indent=1)
    with open(os.path.join(a.out, "validation.json"), "w") as f:
        json.dump(val, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    log("done. files in", a.out)
    print("\n=== REGION SUMMARY ==="); print(pd.DataFrame(reg_sum).to_string(index=False))
    print("\n=== VALIDATION ==="); print(json.dumps({k: v for k, v in val.items() if k != "calibration"}, indent=1, default=str))
    print("\n=== AUDIT ==="); print(json.dumps(audit, indent=1))
    print("\n=== VERDICT COUNTS (region x species) ==="); print(RT.verdict.value_counts().to_string())


if __name__ == "__main__":
    main()
