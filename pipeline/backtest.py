"""Back-test the respiratory forecast used by Frostline against CDC's own state activity levels.

An infusion in week t can only use CDC data through week t-2 (CDC posts a week's levels the
following Friday). The nadir window, days 7 to 12 after the infusion, falls mostly in week t+1.
Each method predicts whether week t+1 will be rated High or Very High by CDC.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "data"
HIGH = {"High", "Very High"}
SKIP = {"United States", "Guam", "American Samoa", "Northern Mariana Islands", "Virgin Islands", "Puerto Rico"}


def load():
    a = pd.read_json(DATA / "ari_levels.json")
    a["week_end"] = pd.to_datetime(a.week_end)
    a = a[~a.geography.isin(SKIP) & (a.label != "Data Unavailable")]
    a["high"] = a.label.isin(HIGH)
    a["season"] = np.where(a.week_end.dt.month >= 8, a.week_end.dt.year, a.week_end.dt.year - 1)
    return a.sort_values(["geography", "week_end"])


def thresholds(train):
    pooled_hi = train[train.high].percent_visits_ari.median()
    pooled_lo = train[train.label == "Moderate"].percent_visits_ari.median()
    out = {}
    for g, d in train.groupby("geography"):
        hi = d[d.high].percent_visits_ari
        mo = d[d.label == "Moderate"].percent_visits_ari
        out[g] = ((hi.median() if len(hi) else pooled_hi) + (mo.median() if len(mo) else pooled_lo)) / 2
    return out, (pooled_hi + pooled_lo) / 2


def trend_forecast(pcts, horizon=3, k=3):
    y = np.log(np.asarray(pcts[-k:], dtype=float))
    slope = np.polyfit(np.arange(len(y)), y, 1)[0] if len(y) > 1 else 0.0
    slope = float(np.clip(slope, -0.25, 0.25))
    return float(np.exp(y[-1] + slope * horizon))


def run(a, test_season, train):
    thr, pooled = thresholds(train)
    rows = []
    for g, d in a[a.season == test_season].groupby("geography"):
        d = d.reset_index(drop=True)
        for i in range(4, len(d) - 1):
            target = d.loc[i + 1]
            if target.week_end.month in (5, 6, 7, 8, 9):
                continue
            known = d.loc[: i - 2]
            if (target.week_end - known.week_end.iloc[-1]).days != 21:
                continue
            pred = trend_forecast(known.percent_visits_ari.values)
            rows.append({
                "state": g, "week_end": target.week_end.date().isoformat(), "truth": bool(target.high),
                "calendar": target.week_end.month in (12, 1, 2),
                "persistence": bool(known.high.iloc[-1]),
                "frostline": pred >= thr.get(g, pooled),
                "pred_pct": round(pred, 2), "threshold": round(thr.get(g, pooled), 2),
            })
    return pd.DataFrame(rows), thr, pooled


def score(df, col):
    tp = int((df[col] & df.truth).sum()); fp = int((df[col] & ~df.truth).sum())
    fn = int((~df[col] & df.truth).sum()); tn = int((~df[col] & ~df.truth).sum())
    return {"caught": tp, "missed": fn, "false_alarms": fp, "quiet_ok": tn,
            "recall": round(tp / max(tp + fn, 1), 3), "precision": round(tp / max(tp + fp, 1), 3),
            "accuracy": round((tp + tn) / len(df), 3)}


def main():
    a = load()
    s25, s26 = a[a.season == 2025], a[a.season == 2026]
    t25, _, _ = run(a, 2025, s26)
    t26, _, _ = run(a, 2026, s25)
    thr_live, pooled_live = thresholds(a)
    report = {}
    for name, df in [("2025-26 season (thresholds from 2026-27)", t25), ("2026-27 season so far (thresholds from 2025-26)", t26), ("both", pd.concat([t25, t26]))]:
        report[name] = {"n": len(df), "high_weeks": int(df.truth.sum()),
                        **{m: score(df, m) for m in ["calendar", "persistence", "frostline"]}}
    both = pd.concat([t25, t26])
    nov = both[both.truth & pd.to_datetime(both.week_end).dt.month.isin([10, 11, 3, 4])]
    report["high_weeks_outside_dec_feb"] = int(len(nov))
    latest = a.week_end.max()
    report["latest_week"] = latest.date().isoformat()
    report["states_high_latest"] = sorted(a[(a.week_end == latest) & a.high].geography.tolist())
    print(json.dumps(report, indent=1))
    (DATA / "backtest.json").write_text(json.dumps(report, indent=1))
    both.to_csv(DATA / "backtest_rows.csv", index=False)
    (DATA / "thresholds.json").write_text(json.dumps({"by_state": {k: round(v, 2) for k, v in thr_live.items()}, "pooled": round(pooled_live, 2)}, indent=1))


if __name__ == "__main__":
    main()
