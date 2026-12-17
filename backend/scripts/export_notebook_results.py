"""Export the notebook's results as JSON for the web app.

Runs the code cells of ``credit_risk_modeling.ipynb`` in memory (the notebook file is never modified),
then turns the objects it creates into compact JSON files under ``backend/app/data``. Every number the
app shows therefore comes from the notebook itself.

Usage (from the repository root):
    .venv/bin/python backend/scripts/export_notebook_results.py            # run notebook, export
    .venv/bin/python backend/scripts/export_notebook_results.py --cache    # reuse a cached run if present

The full notebook run takes about 5-6 minutes; ``--cache`` stores the resulting state in
``.cache/notebook_state.pkl`` (git-ignored) so later exports take seconds.
"""

from __future__ import annotations

import argparse
import contextlib
import io
import json
import math
import os
import shutil
import sys
import time
import warnings
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_NOTEBOOK = ROOT / "credit_risk_modeling.ipynb"
DEFAULT_OUT = ROOT / "backend" / "app" / "data"
CACHE_PATH = ROOT / ".cache" / "notebook_state.pkl"
# The notebook saves the model to models/; the backend serves its own copy so backend/ deploys on its own
NOTEBOOK_MODEL_DIR = ROOT / "models"
ARTIFACTS_DIR = ROOT / "backend" / "artifacts"
ARTIFACT_FILES = ("credit_risk_xgb.pkl", "model_card.json")

# Cells with side effects outside memory (saving / reloading the model) are skipped
SKIP_CELL_MARKERS = ("cloudpickle.dump(artifact", "reload_script = ")


# ----------------------------------------------------------------------------- running the notebook
def run_notebook(notebook: Path) -> dict:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    cells = json.loads(notebook.read_text())["cells"]
    code_cells = ["".join(c["source"]) for c in cells if c["cell_type"] == "code"]

    namespace: dict = {"__name__": "__main__", "display": lambda *a, **k: None}
    plt.show = lambda *a, **k: plt.close("all")

    os.chdir(ROOT)  # the notebook reads credit_risk_dataset.csv relative to the repo root
    start = time.time()
    for i, source in enumerate(code_cells, start=1):
        if any(marker in source for marker in SKIP_CELL_MARKERS):
            print(f"  cell {i:3d}/{len(code_cells)}: skipped (writes model files)")
            continue
        with warnings.catch_warnings(), contextlib.redirect_stdout(io.StringIO()):
            warnings.simplefilter("ignore")
            exec(compile(source, f"<notebook cell {i}>", "exec"), namespace)
        plt.close("all")
        if i % 10 == 0:
            print(f"  cell {i:3d}/{len(code_cells)} done ({time.time() - start:.0f}s)")
    print(f"Notebook run finished in {time.time() - start:.0f}s")
    return namespace


def load_state(notebook: Path, use_cache: bool) -> dict:
    import cloudpickle

    if use_cache and CACHE_PATH.exists():
        print(f"Using cached notebook state: {CACHE_PATH.relative_to(ROOT)}")
        return cloudpickle.loads(CACHE_PATH.read_bytes())

    namespace = run_notebook(notebook)
    if use_cache:
        state = {}
        for key, value in namespace.items():
            if key.startswith("__") or type(value).__name__ == "module":
                continue
            try:
                cloudpickle.dumps(value)
                state[key] = value
            except Exception:  # unpicklable helpers (open figures, generators...) are not needed
                pass
        CACHE_PATH.parent.mkdir(exist_ok=True)
        CACHE_PATH.write_bytes(cloudpickle.dumps(state))
        print(f"Cached notebook state to {CACHE_PATH.relative_to(ROOT)}")
    return namespace


# ----------------------------------------------------------------------------- JSON helpers
def clean(value, digits: int = 5):
    """Recursively convert numpy / pandas values into JSON-safe Python, rounding floats."""
    if isinstance(value, dict):
        return {str(k): clean(v, digits) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean(v, digits) for v in value]
    if isinstance(value, np.ndarray):
        return [clean(v, digits) for v in value.tolist()]
    if isinstance(value, (np.bool_, bool)):
        return bool(value)
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (float, np.floating)):
        value = float(value)
        return None if math.isnan(value) or math.isinf(value) else round(value, digits)
    if isinstance(value, pd.Interval):
        return str(value)
    return value


def records(frame: pd.DataFrame, index_name: str | None = None) -> list[dict]:
    frame = frame.copy()
    if index_name is not None:
        frame = frame.rename_axis(index_name).reset_index()
    frame.columns = [str(c) for c in frame.columns]
    return clean(frame.to_dict(orient="records"))


def resample_curve(x, y, grid=np.linspace(0, 1, 101)):
    """Interpolate a monotone curve (e.g. ROC) onto a fixed grid so the JSON stays small."""
    order = np.argsort(x, kind="stable")
    return {"x": clean(grid), "y": clean(np.interp(grid, np.asarray(x)[order], np.asarray(y)[order]))}


# ----------------------------------------------------------------------------- payload builders
def build_overview(ns: dict) -> dict:
    df, df_clean, train_df, test_df, TARGET = ns["df"], ns["df_clean"], ns["train_df"], ns["test_df"], ns["TARGET"]
    card = json.loads((ROOT / "models" / "model_card.json").read_text())
    log = pd.DataFrame(ns["cleaning_log"], columns=["step", "rows_after"])
    log["rows_removed"] = (-log["rows_after"].diff()).fillna(0).astype(int)
    comparison = ns["comparison"]
    final, bench = ns["FINAL_MODEL"], ns["BENCHMARK_MODEL"]
    return {
        "dataset": {"rows": len(df), "columns": df.shape[1], "features": df.shape[1] - 1,
                    "default_rate": df[TARGET].mean(), "clean_rows": len(df_clean),
                    "train_rows": len(train_df), "test_rows": len(test_df),
                    "numeric": ns["NUM_COLS"], "categorical": ns["CAT_COLS"], "target": TARGET},
        "cleaning": records(log),
        "models_compared": len({name for name, fs in ns["results"] if fs == "full"}),
        "final_model": final,
        "benchmark_model": bench,
        "threshold": ns["threshold_cost"],
        "benchmark_threshold": ns["benchmark_threshold"],
        "cost_ratio": ns["COST_RATIO"],
        "test": {
            "final": clean(comparison.loc[(final, "test")].to_dict()),
            "benchmark": clean(comparison.loc[(bench, "test")].to_dict()),
            "final_cv": clean(comparison.loc[(final, "CV (train)")].to_dict()),
            "decisions": clean(ns["decision_test"].loc[(final, "test")].to_dict()),
            "benchmark_decisions": clean(ns["decision_test"].loc[(bench, "test")].to_dict()),
            "roc_auc_ci": clean(ns["ci"].loc[(final, "roc_auc")].to_dict()),
        },
        "model_card": card,
    }


def build_analysis(ns: dict) -> dict:
    train_df, df, TARGET = ns["train_df"], ns["df"], ns["TARGET"]
    NUM_COLS, CAT_COLS = ns["NUM_COLS"], ns["CAT_COLS"]
    overall = train_df[TARGET].mean()

    # Target balance and missingness (full raw data, as in phase 1)
    target = df[TARGET].value_counts().sort_index()
    missing_rows = []
    for col in ["person_emp_length", "loan_int_rate"]:
        is_missing = df[col].isna()
        from scipy.stats import chi2_contingency

        _, p_value, _, _ = chi2_contingency(pd.crosstab(is_missing, df[TARGET]))
        missing_rows.append({"column": col, "n_missing": int(is_missing.sum()), "pct_missing": is_missing.mean() * 100,
                             "default_rate_missing": df.loc[is_missing, TARGET].mean(),
                             "default_rate_present": df.loc[~is_missing, TARGET].mean(), "p_value": p_value})

    # Distributions by class (income on a log10 scale, as in the notebook)
    distributions = {}
    for col in NUM_COLS:
        x = train_df[col]
        log_scale = col == "person_income"
        values = np.log10(x) if log_scale else x
        lo, hi = values.quantile(0.005), values.quantile(0.995)
        edges = np.linspace(lo, hi, 41)
        dens = {}
        for label in (0, 1):
            v = values[(train_df[TARGET] == label) & values.notna()]
            counts, _ = np.histogram(v.clip(lo, hi), bins=edges, density=True)
            dens["repaid" if label == 0 else "default"] = counts
        distributions[col] = {"edges": clean(edges, 4), "log10": log_scale, **{k: clean(v, 5) for k, v in dens.items()},
                              "stats": clean(x.describe(percentiles=[0.01, 0.5, 0.99]).to_dict())}

    rate_by_bin = {col: records(ns["default_rate_by_bin"](train_df, col).assign(
        label=lambda t: t.index.astype(str)), None) for col in NUM_COLS}
    rate_by_category = {col: records(train_df.groupby(col)[TARGET].agg(n="size", default_rate="mean")
                                     .sort_values("default_rate"), "category") for col in CAT_COLS}

    home_grade = pd.crosstab(train_df["person_home_ownership"], train_df["loan_grade"],
                             values=train_df[TARGET], aggfunc="mean")
    corr = train_df[NUM_COLS].corr(method="spearman")

    woe_grade = ns["woe_table"](train_df, "loan_grade")
    woe_income = ns["woe_table"](train_df, "person_income")
    iv = ns["iv_summary"].sort_values("IV", ascending=False)

    grade_rate = train_df.groupby("loan_grade")["loan_int_rate"].describe()[["min", "25%", "50%", "75%", "max"]]

    lti_bins = pd.cut(train_df["loan_amnt"] / train_df["person_income"], [0, 0.1, 0.2, 0.3, 0.4, 0.5, 1.0])
    home_lti = train_df.groupby([train_df["person_home_ownership"], lti_bins], observed=True)[TARGET]
    home_lti_rate, home_lti_count = home_lti.mean().unstack(), home_lti.size().unstack()

    explained = pd.DataFrame({"explained_var": ns["pca"].explained_variance_ratio_,
                              "cumulative": ns["pca"].explained_variance_ratio_.cumsum()},
                             index=[f"PC{k + 1}" for k in range(len(ns["pca"].explained_variance_ratio_))])

    return {
        "overall_default_rate": overall,
        "target": {"repaid": int(target[0]), "default": int(target[1])},
        "missing": clean(missing_rows),
        "duplicates": int(df.duplicated().sum()),
        "rule_violations": clean(ns["violations"].to_dict()),
        "distributions": distributions,
        "rate_by_bin": rate_by_bin,
        "rate_by_category": rate_by_category,
        "home_grade_rate": {"rows": list(home_grade.index), "cols": list(home_grade.columns),
                            "values": clean(home_grade.to_numpy())},
        "spearman": {"labels": NUM_COLS, "values": clean(corr.to_numpy(), 3)},
        "vif": clean(ns["vif"].sort_values(ascending=False).to_dict(), 3),
        "iv": records(iv, "feature"),
        "woe_grade": records(woe_grade[["good", "bad", "woe", "iv_part"]], "bin"),
        "woe_income": records(woe_income[["good", "bad", "woe", "iv_part"]].set_axis(
            woe_income.index.astype(str)), "bin"),
        "single_feature_auc": clean(pd.Series(ns["single_auc"]).sort_values(ascending=False).to_dict(), 4),
        "grade_rate_box": records(grade_rate, "grade"),
        "home_lti": {"rows": list(home_lti_rate.index), "cols": [str(c) for c in home_lti_rate.columns],
                     "rate": clean(home_lti_rate.to_numpy()), "count": clean(home_lti_count.to_numpy())},
        "pca": records(explained, "component"),
    }


def build_models(ns: dict) -> dict:
    from sklearn.metrics import precision_recall_curve, roc_auc_score, roc_curve
    from sklearn.calibration import calibration_curve

    y_train, oof = ns["y_train"], ns["oof"]
    table = pd.DataFrame.from_dict(ns["results"], orient="index")
    table.index = pd.MultiIndex.from_tuples(table.index, names=["model", "feature_set"])
    leaderboard = records(table.drop(columns="feature_set", errors="ignore").reset_index())

    curve_models = [m for m in ["LogReg (L2)", "LogReg (L2) + affordability", "Decision tree (depth 8)",
                                "Random forest", "HistGradientBoosting", "XGBoost", "LightGBM", "CatBoost",
                                "XGBoost (tuned)", "LightGBM (tuned)"] if m in oof]
    roc, pr, calibration, gains = {}, {}, {}, {}
    for name in curve_models:
        prob = oof[name]
        fpr, tpr, _ = roc_curve(y_train, prob)
        roc[name] = {**resample_curve(fpr, tpr), "auc": roc_auc_score(y_train, prob)}
        precision, recall, _ = precision_recall_curve(y_train, prob)
        pr[name] = resample_curve(recall, precision)
        frac, mean_pred = calibration_curve(y_train, prob, n_bins=10, strategy="quantile")
        calibration[name] = {"predicted": clean(mean_pred), "actual": clean(frac),
                             "ece": float(np.mean(np.abs(frac - mean_pred)))}
        g = ns["gains_table"](prob, y_train)
        gains[name] = clean(np.r_[0, g["cum_pct_of_defaults"].to_numpy()])

    # Significance vs XGBoost (phase 6) and tuned comparisons (phase 7)
    fold_scores, ttest = ns["fold_scores"], ns["corrected_paired_ttest"]

    def compare(a, b):
        sa, sb = fold_scores(oof[a]), fold_scores(oof[b])
        diff, p = ttest(sa, sb)
        return {"a": a, "b": b, "mean_auc_diff": diff, "folds_won": int((sa > sb).sum()), "p_value": p,
                "significant": bool(p < 0.05)}

    pairs = [("XGBoost", other) for other in ["LightGBM", "CatBoost", "HistGradientBoosting", "Random forest",
                                               "LogReg (L2) + affordability", "LogReg (L2)"]]
    pairs += [("XGBoost (tuned)", "XGBoost"), ("LightGBM (tuned)", "LightGBM"), ("XGBoost (tuned)", "LightGBM (tuned)")]
    significance = clean([compare(a, b) for a, b in pairs if a in oof and b in oof])

    fold_auc = {name: clean(fold_scores(oof[name]), 4) for name in curve_models}

    def store_table(name):
        t = pd.DataFrame.from_dict(ns[name], orient="index")
        t.index = [k[0] for k in t.index]
        return records(t, "name")  # keeps feature_set: the same name can appear for both feature sets

    tuning = {}
    for name, search in ns["searches"].items():
        r = pd.DataFrame(search.cv_results_).sort_values("rank_test_roc_auc")
        params = pd.DataFrame(list(r["params"]), index=r.index).rename(columns=lambda c: c.split("__")[1])
        tuning[name] = {
            "default_auc": ns["results"][(name, "full")]["roc_auc"],
            "configs": records(pd.concat([pd.DataFrame({"roc_auc": r["mean_test_roc_auc"], "roc_auc_std": r["std_test_roc_auc"],
                                                        "train_roc_auc": r["mean_train_roc_auc"],
                                                        "log_loss": -r["mean_test_log_loss"]}), params], axis=1)),
            "best_params": clean({k.split("__")[1]: v for k, v in ns["best_params"](search).items()}),
        }

    thresholds = ns["final_thresholds"].copy()
    expected_cost = ns["expected_cost"]
    for ratio in [1, 2, 3, 5, 7, 10]:
        thresholds[f"cost_{ratio}"] = expected_cost(thresholds, ratio)
    bench_thr = ns["benchmark_thresholds"]

    return {
        "leaderboard": leaderboard,
        "candidates": curve_models,
        "roc": roc, "pr": pr, "calibration": calibration, "gains": gains, "fold_auc": fold_auc,
        "significance": significance,
        "ablation": store_table("ablation_results"),
        "class_weight": store_table("weight_results"),
        "c_sweep": store_table("c_sweep"),
        "depth_sweep": store_table("depth_sweep"),
        "tuning": tuning,
        "calibration_methods": store_table("calibration_results"),
        "threshold": {
            "final_model": ns["FINAL_MODEL"], "benchmark_model": ns["BENCHMARK_MODEL"],
            "chosen": ns["threshold_cost"], "f1_best": ns["threshold_f1"], "benchmark_chosen": ns["benchmark_threshold"],
            "cost_ratio": ns["COST_RATIO"], "lgd": ns["LGD"], "interest_margin": ns["INTEREST_MARGIN"],
            "table": records(thresholds, "threshold"),
            "benchmark_table": records(bench_thr, "threshold"),
            "sensitivity": records(pd.DataFrame(ns["sensitivity"])),
        },
    }


def build_interpretation(ns: dict) -> dict:
    shap_values, X_t, readable = ns["shap_values"], ns["X_train_t"], ns["readable_train"]
    values = shap_values.values
    columns = list(X_t.columns)

    # Beeswarm: a fixed random sample of applicants; colour = within-feature percentile of the input value
    rng = np.random.default_rng(42)
    sample = rng.choice(len(X_t), 1200, replace=False)
    mean_abs = pd.Series(np.abs(values).mean(axis=0), index=columns).sort_values(ascending=False)
    beeswarm = []
    for col in mean_abs.index:
        j = columns.index(col)
        pct = X_t[col].rank(pct=True).to_numpy()
        beeswarm.append({"feature": col, "shap": clean(values[sample, j], 3), "value_pct": clean(pct[sample], 3)})

    per_category = {}
    for col in ["grade_ordinal", "person_home_ownership", "loan_intent"]:
        s = pd.Series(values[:, columns.index(col)]).groupby(readable[col].to_numpy()).mean()
        s = s.reindex(ns["GRADE_ORDER"]) if col == "grade_ordinal" else s.sort_values()
        per_category["loan_grade" if col == "grade_ordinal" else col] = clean(s.to_dict(), 4)

    # Loan-to-income dependence, coloured by home ownership (sample per home type)
    lti = X_t["loan_to_income"].to_numpy()
    lti_shap = values[:, columns.index("loan_to_income")]
    home_shap = values[:, columns.index("person_home_ownership")]
    home = readable["person_home_ownership"].to_numpy()
    dependence = {}
    for h in ["RENT", "MORTGAGE", "OWN", "OTHER"]:
        idx = np.where(home == h)[0]
        idx = rng.choice(idx, min(len(idx), 900), replace=False)
        dependence[h] = {"lti": clean(lti[idx], 3), "lti_shap": clean(lti_shap[idx], 3),
                         "combined": clean(lti_shap[idx] + home_shap[idx], 3)}

    pairs = ns["pair_strength"].where(ns["upper"]).stack().sort_values(ascending=False).head(8)
    interactions = [{"a": a, "b": b, "strength": float(v)} for (a, b), v in pairs.items()]

    examples = []
    final_prob, y_train = ns["final_prob"], ns["y_train"]
    for label, i in ns["example_idx"].items():
        contrib = pd.Series(values[i], index=columns).sort_values(key=np.abs, ascending=False)
        examples.append({
            "label": label, "probability": final_prob[i], "oof_probability": ns["oof"][ns["FINAL_MODEL"]][i],
            "actual": int(y_train.iloc[i]), "base_value": shap_values.base_values[i],
            "contributions": [{"feature": f, "value": str(ns["format_value"](readable.iloc[i][f])), "shap": float(v)}
                              for f, v in contrib.items()],
            "inputs": clean(ns["X_train"][ns["FULL_COLS"]].iloc[i].to_dict()),
        })

    what_if = pd.DataFrame({"loan_amnt": ns["amounts"], "probability": ns["what_if_prob"],
                            "loan_to_income": (ns["what_if"]["loan_amnt"] / ns["what_if"]["person_income"]).to_numpy()})

    age_table = pd.DataFrame({"mean_shap": ns["age_shap"].groupby(ns["age_band"], observed=True).mean(),
                              "largest_push": ns["age_shap"].groupby(ns["age_band"], observed=True).max(),
                              "applicants": pd.Series(ns["age_band"]).value_counts()})
    age_results = pd.DataFrame.from_dict(ns["age_results"], orient="index")
    age_results.index = [k[0] for k in age_results.index]

    perm = ns["perm_importance"].iloc[::-1]
    perm_records = [{"feature": f, **{f"{m}|{s}": perm.loc[f, (m, s)] for m, s in perm.columns}} for f in perm.index]

    coefs = ns["coefs"]
    relative = {
        "loan_grade (vs A)": ns["relative_odds"]("loan_grade_", "A"),
        "loan_intent (vs VENTURE)": ns["relative_odds"]("loan_intent_", "VENTURE"),
        "prior default (vs N)": ns["relative_odds"]("cb_person_default_on_file_", "N"),
    }
    return {
        "coefficients": clean(coefs.to_dict(), 4),
        "relative_odds": {k: clean(v.to_dict(), 3) for k, v in relative.items()},
        "numeric_odds": records(ns["numeric_odds"], "feature"),
        "permutation": {"models": [ns["FINAL_MODEL"], ns["BENCHMARK_MODEL"]], "rows": clean(perm_records)},
        "shap_base_value": shap_values.base_values[0],
        "shap_mean_abs": clean(mean_abs.to_dict(), 4),
        "beeswarm": beeswarm,
        "per_category": per_category,
        "dependence": dependence,
        "interactions": clean(interactions, 4),
        "examples": clean(examples, 4),
        "what_if": records(what_if),
        "threshold": ns["threshold_cost"],
        "age": {"bands": records(age_table.set_axis(age_table.index.astype(str)), "band"),
                "declined": int(ns["declined"].sum()), "age_reason_count": int(ns["age_is_reason"].sum()),
                "age_reason_share": float(ns["age_is_reason"].mean()),
                "with_vs_without": records(age_results[["roc_auc", "roc_auc_std", "pr_auc", "log_loss", "brier"]], "model")},
    }


def build_evaluation(ns: dict) -> dict:
    from sklearn.metrics import confusion_matrix
    from sklearn.calibration import calibration_curve

    y_test, test_prob, thresholds = ns["y_test"], ns["test_prob"], ns["thresholds"]
    comparison = ns["comparison"].reset_index().rename(columns={"level_0": "model", "level_1": "split"})
    ci = ns["ci"].reset_index()

    confusion, calibration, gains = {}, {}, {}
    for name, prob in test_prob.items():
        tn, fp, fn, tp = confusion_matrix(y_test, (prob >= thresholds[name]).astype(int)).ravel()
        confusion[name] = {"TN": int(tn), "FP": int(fp), "FN": int(fn), "TP": int(tp), "threshold": thresholds[name]}
        frac, mean_pred = calibration_curve(y_test, prob, n_bins=10, strategy="quantile")
        calibration[name] = {"predicted": clean(mean_pred), "actual": clean(frac),
                             "ece": float(np.mean(np.abs(frac - mean_pred)))}
        gains[name] = records(ns["gains_table"](prob, y_test), "decile")

    decision = ns["decision_test"].reset_index().rename(columns={"level_0": "model", "level_1": "source"})
    test_view = ns["test_view"]
    profile = test_view.groupby("outcome").agg(
        applicants=("prob", "size"), mean_prob=("prob", "mean"),
        median_income=("person_income", "median"), median_loan_to_income=("loan_to_income", "median"),
        renter_share=("renter", "mean"), grade_D_to_G_share=("grade_D_to_G", "mean"),
        prior_default_share=("prior_default", "mean"))
    segments = {col: records(ns["segment_errors"](col), "segment")
                for col in ["loan_grade", "person_home_ownership", "loan_intent"]}
    misses = ns["confident_misses"][ns["FULL_COLS"] + ["prob"]].assign(looked_safe_because=ns["safe_reasons"])

    return {
        "test_rows": len(y_test), "test_default_rate": y_test.mean(),
        "comparison": records(comparison), "ci": records(ci),
        "decisions": records(decision), "confusion": confusion,
        "calibration": calibration, "gains": gains,
        "outcome_profile": records(profile, "outcome"),
        "segments": segments,
        "mean_push": records(ns["mean_push"], "feature"),
        "confident_misses": records(misses),
    }


def build_schema(ns: dict) -> dict:
    train_df, test_df = ns["train_df"], ns["test_df"]
    numeric = {}
    for col in ns["NUM_COLS"]:
        if col == "loan_percent_income":
            continue  # derived from amount and income by the API
        s = train_df[col]
        numeric[col] = clean({"min": s.min(), "max": s.max(), "p01": s.quantile(0.01), "p99": s.quantile(0.99),
                              "median": s.median(), "integer": bool((s.dropna() % 1 == 0).all())})
    categorical = {col: sorted(train_df[col].dropna().unique().tolist()) for col in ns["CAT_COLS"]}
    # Bounds of derived inputs, so the API can flag applications outside what the model was trained on
    lti = train_df["loan_amnt"] / train_df["person_income"]
    derived = {"loan_to_income": clean({"min": lti.min(), "max": lti.max()})}
    # Interest-rate band and default rate per lender grade: the rate is set almost entirely by the grade
    grade_profile = {}
    for grade, group in train_df.groupby("loan_grade"):
        rate = group["loan_int_rate"].dropna()
        grade_profile[grade] = clean({
            "rate_min": rate.min(), "rate_q1": rate.quantile(0.25), "rate_median": rate.median(),
            "rate_q3": rate.quantile(0.75), "rate_max": rate.max(),
            "default_rate": group[ns["TARGET"]].mean(), "applicants": len(group)})

    # Preset applicants from the test set, picked by the final model's test probability
    prob = ns["test_prob"][ns["FINAL_MODEL"]]
    presets = []
    for label, target in [("Low risk", 0.02), ("Borderline", ns["threshold_cost"]), ("High risk", 0.9)]:
        i = int(np.argmin(np.abs(prob - target)))
        row = test_df.iloc[i]
        presets.append({"label": label, "inputs": clean(row[ns["FULL_COLS"]].drop("loan_percent_income").to_dict())})
    return {"numeric": numeric, "derived": derived, "grade_profile": grade_profile, "categorical": categorical,
            "grade_order": ns["GRADE_ORDER"], "presets": presets}


BUILDERS = {
    "overview": build_overview,
    "analysis": build_analysis,
    "models": build_models,
    "interpretation": build_interpretation,
    "evaluation": build_evaluation,
    "schema": build_schema,
}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--notebook", type=Path, default=DEFAULT_NOTEBOOK)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--cache", action="store_true", help="reuse / store the notebook state in .cache/")
    args = parser.parse_args()

    sys.setrecursionlimit(10_000)
    ns = load_state(args.notebook.resolve(), args.cache)
    args.out.mkdir(parents=True, exist_ok=True)
    for name, build in BUILDERS.items():
        payload = clean(build(ns))
        path = args.out / f"{name}.json"
        path.write_text(json.dumps(payload, separators=(",", ":")))
        print(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size / 1024:.0f} KB)")
    sync_artifacts()


def sync_artifacts() -> None:
    """Copy the model saved by the notebook into backend/artifacts/."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    for name in ARTIFACT_FILES:
        src = NOTEBOOK_MODEL_DIR / name
        if not src.exists():
            print(f"skipped {name}: {src.relative_to(ROOT)} not found (run phase 9 of the notebook)")
            continue
        shutil.copy2(src, ARTIFACTS_DIR / name)
        print(f"copied {src.relative_to(ROOT)} -> {(ARTIFACTS_DIR / name).relative_to(ROOT)}")


if __name__ == "__main__":
    main()
