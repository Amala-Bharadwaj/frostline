"""Pull the nadir and cold-sensitivity sentences Frostline quotes from each drug's FDA label (openFDA)."""
import json
import re
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "data" / "labels.json"

DRUGS = {
    "oxaliplatin": {"nadir": None, "window": [7, 12], "cold": [0, 14], "cold_peak": [0, 2]},
    "docetaxel": {"nadir": r"median time to nadir was 7 days", "window": [5, 9]},
    "paclitaxel": {"nadir": r"Neutrophil nadirs occurred at a median of 11 days", "window": [9, 13]},
    "doxorubicin": {"nadir": r"neutrophil count reaches its nadir 10 to 14 days", "window": [10, 14]},
    "cyclophosphamide": {"nadir": r"nadirs of the reduction in leukocyte count", "window": [7, 14]},
    "carboplatin": {"nadir": r"Median nadir occurs at day 21", "window": [19, 23]},
}
COLD = [r"occurs within hours or 2 days following a dose, resolves within 14 days",
        r"precipitated or exacerbated by exposure to cold temperature",
        r"Do not drink cold drinks or use ice cubes"]
STEPS = [r"Cover your skin if you go outdoors in cold temperatures", r"Do not breathe deeply when exposed to cold air",
         r"Wear gloves to touch cold objects", r"Be aware that most metals are cold to touch",
         r"If your hands get cold, wash them with warm water"]


def label(name):
    url = f"https://api.fda.gov/drug/label.json?search=openfda.generic_name:{name}&limit=10"
    return json.load(urllib.request.urlopen(url))["results"]


def sentence(rec, pattern):
    text = " ".join(" ".join(v) for k, v in rec.items() if k != "openfda" and isinstance(v, list) and v and isinstance(v[0], str))
    text = re.sub(r"</?[a-zA-Z][^>]*>", " ", text)
    m = re.search(r"[^.]*" + pattern + r"[^.]*\.", text, re.I)
    return re.sub(r"^Acute Neuropathy ", "", re.sub(r"\s+", " ", m.group(0)).strip()) if m else None


def main():
    out = {}
    for name, spec in DRUGS.items():
        recs = label(name)
        rec = next((r for r in recs if spec["nadir"] is None or sentence(r, spec["nadir"])), recs[0])
        entry = {"set_id": rec["set_id"], "effective": rec.get("effective_time"),
                 "dailymed": f"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid={rec['set_id']}",
                 "window": spec["window"], "nadir_quote": sentence(rec, spec["nadir"]) if spec["nadir"] else None}
        if "cold" in spec:
            entry.update(cold=spec["cold"], cold_peak=spec["cold_peak"], cold_quotes=[sentence(rec, p) for p in COLD],
                         cold_steps=[sentence(rec, p) for p in STEPS])
        out[name] = entry
        print(name, entry.get("nadir_quote"), entry.get("cold_quotes"))
    OUT.write_text(json.dumps(out, indent=1))


if __name__ == "__main__":
    main()
