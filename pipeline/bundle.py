"""Write the compact JSON files the web app loads."""
import json
from pathlib import Path

import pandas as pd

from backtest import load

DATA = Path(__file__).resolve().parents[1] / "data"
WEB = Path(__file__).resolve().parents[1] / "docs" / "data"


def main():
    WEB.mkdir(parents=True, exist_ok=True)
    a = load()
    snap = {g: [[r.week_end.date().isoformat(), round(r.percent_visits_ari, 2), r.label] for r in d.itertuples()] for g, d in a.groupby("geography")}
    (WEB / "ari_snapshot.json").write_text(json.dumps(snap, separators=(",", ":")))
    rows = pd.read_csv(DATA / "backtest_rows.csv")
    by_state = {g: [[r.week_end, int(r.truth), int(r.calendar), int(r.persistence), int(r.frostline)] for r in d.itertuples()] for g, d in rows.groupby("state")}
    (WEB / "backtest_rows.json").write_text(json.dumps(by_state, separators=(",", ":")))
    for f in ["backtest.json", "thresholds.json", "labels.json"]:
        (WEB / f).write_text((DATA / f).read_text())


if __name__ == "__main__":
    main()
