# Frostline

Frostline is a winter calendar for people on chemotherapy. You choose a regimen, enter the date of your most recent infusion and type your town, and it shows the next 16 days with two kinds of risk marked on them: the days when cold weather is most likely to set off oxaliplatin nerve symptoms, and the days when your white cells are likely to be at their lowest while respiratory illness is High in your state.

Live tool: https://amala-bharadwaj.github.io/frostline/

## Why

Winter hits people on chemotherapy in two ways, on different days. The FDA label for oxaliplatin, which is part of the FOLFOX and CAPOX regimens used for colon cancer, says acute nerve symptoms appear within hours or 2 days of a dose, last up to 14 days, and are set off or made worse by cold air, cold drinks and cold objects. Separately, the CDC says neutropenia (a low white-cell count) often happens 7 to 12 days after chemotherapy, and in winter that window overlaps the respiratory virus season. Patients are usually told flu peaks between December and February, but in the week ending November 21, 2026 the CDC already rated respiratory illness High in Alabama, Louisiana, Mississippi, Texas and Wyoming.

## What it does

- Turns the regimen and infusion dates into calendar days: the oxaliplatin cold-sensitive window from the FDA label, and the low white-cell window from each drug's FDA label (or the CDC's 7 to 12 days where the label gives no timing).
- Pulls the 16-day forecast for the town from Open-Meteo and marks a frost day when the feels-like low is below the patient's own comfort line during the first 2 days after an oxaliplatin dose.
- Pulls the state's weekly acute respiratory illness level from the CDC (data.cdc.gov dataset f3zz-zga5) live in the browser, and for weeks the CDC has not published yet, projects the level from the last three weeks' trend.
- For every flagged day it lists the steps from the FDA label and CDC pages word for word, with a link to each source.
- An accuracy tab back-tests the respiratory outlook against the CDC's own ratings.

It does not diagnose anything, store anything, or replace the care team. The only thing sent anywhere is the town name, to the forecast and geocoding service.

## How well the respiratory outlook works

For every state and every week from October through April since the CDC began publishing these levels (October 2025), the outlook was asked whether the week would be rated High or Very High, using only data published three weeks earlier, since that is what a patient has on infusion day. It was compared with two simple rules: warn every week from December to February, and warn if the last published week was High. Thresholds for each season came from the other season.

| Season | High weeks | Calendar rule caught | Calendar false alarms | Frostline caught | Frostline false alarms |
|---|---|---|---|---|---|
| 2025-26 | 195 | 187 | 476 | 89 | 210 |
| 2026-27 so far | 24 | 10 | 88 | 15 | 36 |

In the 2025-26 season, which peaked squarely in December and January, the calendar rule caught more High weeks, at the cost of more than twice as many false alarms. In the current season, which turned High in November in several states, the trend outlook caught more. Neither is good enough to relax on, so the tool always shows the CDC's actual rating when one exists and uses the outlook only for weeks not yet published. The test used revised CDC numbers, not the numbers as first released, and covers only about one and a half seasons because the CDC levels start in October 2025.

## Data sources

- FDA drug labels through openFDA: oxaliplatin, docetaxel, paclitaxel, doxorubicin, cyclophosphamide, carboplatin. The exact sentences used are in `docs/data/labels.json` with their DailyMed set IDs.
- CDC, Preventing Infections in Cancer Patients; Flu and People with Cancer; Preventing Respiratory Illnesses.
- CDC, Level of Acute Respiratory Illness (ARI) Activity by State, data.cdc.gov dataset f3zz-zga5.
- Open-Meteo forecast and geocoding APIs.

## Running it

The site is static and lives in `docs/`. Serve that folder with any static server, for example `python -m http.server -d docs`.

To rebuild the data files:

```
python pipeline/fetch_labels.py
curl -s 'https://data.cdc.gov/resource/f3zz-zga5.json?$limit=50000' -o data/ari_levels.json
cd pipeline && python backtest.py && python bundle.py
```

`pipeline/model_check.py` compares the trend outlook with a logistic model on the same split; it is not used by the site.

## Choices worth knowing about

- Where a label gives only a median nadir day (docetaxel day 7, paclitaxel day 11, carboplatin day 21), the window is that day plus or minus 2 days.
- The comfort line starts at 32 F. No published temperature threshold for oxaliplatin symptoms in patients was found, so the patient moves it to match their own experience.
- The outlook's High line for each state is halfway between the median percentage in weeks the CDC rated Moderate and in weeks it rated High.
