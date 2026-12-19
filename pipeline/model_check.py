import numpy as np, pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, brier_score_loss
from backtest import load, thresholds

LV = {"Very Low": 0, "Low": 1, "Moderate": 2, "High": 3, "Very High": 4}

def rows(a, season, thr, pooled):
    out = []
    for g, d in a[a.season == season].groupby("geography"):
        d = d.reset_index(drop=True)
        for i in range(4, len(d) - 1):
            t = d.loc[i + 1]
            if t.week_end.month in (5, 6, 7, 8, 9): continue
            k = d.loc[: i - 2]
            if (t.week_end - k.week_end.iloc[-1]).days != 21: continue
            y = np.log(k.percent_visits_ari.values[-3:])
            out.append({"state": g, "week_end": t.week_end, "truth": int(t.high),
                        "rel": y[-1] - np.log(thr.get(g, pooled)), "slope": np.polyfit(range(3), y, 1)[0],
                        "lvl": LV[k.label.iloc[-1]], "dec_feb": int(t.week_end.month in (12, 1, 2))})
    return pd.DataFrame(out)

a = load()
F = ["rel", "slope", "lvl"]
for test, train in [(2025, 2026), (2026, 2025)]:
    thr, pooled = thresholds(a[a.season == train])
    tr, te = rows(a, train, thr, pooled), rows(a, test, thr, pooled)
    m = LogisticRegression().fit(tr[F], tr.truth)
    p = m.predict_proba(te[F])[:, 1]
    clim = tr.groupby(tr.week_end.dt.month).truth.mean()
    pc = te.week_end.dt.month.map(clim).fillna(0).values
    print(test, "n", len(te), "auc model", round(roc_auc_score(te.truth, p), 3), "auc month", round(roc_auc_score(te.truth, pc), 3),
          "brier model", round(brier_score_loss(te.truth, p), 4), "brier month", round(brier_score_loss(te.truth, pc), 4), "coef", m.coef_.round(2), m.intercept_.round(2))
