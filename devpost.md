# Devpost submission: CodeTheCure Winter Hackathon

## Project name

Frostline

## Tagline

A winter calendar for people on chemotherapy: which days the cold will hurt and which days infections are most dangerous, from FDA labels, the live forecast and CDC data.

## Category

Patient Experience and Support (high school division).

## Links

Repository: https://github.com/Amala-Bharadwaj/frostline

Live demo (no login): https://amala-bharadwaj.github.io/frostline/

Video: (add the YouTube link after uploading)

## Project Description Abstract (300 words max)

Winter hurts people on chemotherapy in two ways, on different days. The FDA label for oxaliplatin, part of the FOLFOX and CAPOX regimens used for colon cancer, says nerve symptoms appear within hours or 2 days of a dose, can last up to 14 days, and are set off by cold air, cold drinks and cold objects. A week later comes the second danger: the CDC says white cells often bottom out 7 to 12 days after chemotherapy, in the middle of respiratory virus season. Patients are told flu peaks from December to February, but in the week ending November 21, 2026, the CDC already rated respiratory illness High in five states.

Frostline puts both on one calendar. A patient or caregiver picks a regimen, enters the last infusion date and types a town. Frostline turns each drug's FDA label into dates, pulls the 16-day forecast for that town and the state's weekly CDC respiratory illness level, and marks frost days (just after an oxaliplatin dose, with the feels-like low below the patient's own comfort line) and shield days (low white-cell days in a High respiratory week). Each day lists the FDA label's or CDC's own steps word for word, with a link to the source.

Because CDC numbers run about two weeks behind, Frostline projects unpublished weeks from the last three weeks' trend. I back-tested that outlook on 1,832 state-weeks against the CDC's actual ratings. This season it caught 15 of 24 High weeks, against 10 for the December to February rule; last season the calendar rule caught more, so the tool always shows the CDC's real rating when one exists.

Frostline is free, needs no login, stores nothing, and never diagnoses: it helps patients plan their winter and tells them when to call their care team.

## Inspiration

Most advice about chemotherapy in winter comes as a printed handout: avoid the cold, watch for fever, get your flu shot. While reading the FDA label for oxaliplatin, I noticed how specific it is. It says the nerve symptoms start within hours or 2 days of a dose, that they are set off by cold temperature and cold objects, and it tells patients to wear gloves to touch cold objects and to remember that most metals are cold to touch, especially in winter. The CDC is just as specific about the other winter risk: neutropenia often happens 7 to 12 days after chemotherapy. Both of these are about particular days, but a handout cannot know which days are cold where you live or when respiratory illness is rising in your state. I wanted a tool that turns that guidance into a calendar for one patient's actual schedule and town.

## What it does

Frostline asks for four things: the chemotherapy regimen, the date of the most recent infusion, the number of days between infusions, and a US town. An optional slider sets the temperature where cold starts to bother the patient.

It then draws the next 16 days. A ribbon chart shows the real forecast lows and feels-like lows for the town, the patient's comfort line, the cold-sensitive window after each oxaliplatin dose, and the low white-cell window for each drug in the regimen. Below it, each day is a card. Frost days are the first 2 days after an oxaliplatin dose when the feels-like low is below the comfort line. Shield days are low white-cell days in a week when the state's respiratory illness is rated High. Clicking a day shows the forecast numbers, the steps to take that day, and the exact FDA label or CDC sentence behind them, with a link.

A respiratory panel shows the state's weekly share of emergency visits for acute respiratory illness from the CDC this season and last, the weeks the CDC rated High, the projected weeks ahead, and the patient's low white-cell weeks on the same chart. An accuracy tab shows how that projection did against the CDC's own ratings in every state, and a sources tab lists every quoted sentence. The calendar can be printed as a fridge sheet.

## How I built it

The site is plain HTML, CSS and JavaScript with hand-drawn SVG charts, hosted on GitHub Pages. In the browser it calls three public services: the Open-Meteo geocoding and forecast APIs for the town and its 16-day forecast, and the CDC's data.cdc.gov API for the state's acute respiratory illness levels (dataset f3zz-zga5). If the CDC request fails, it falls back to a saved copy.

A Python pipeline pulls the drug label text from openFDA and extracts the sentences the site quotes: the oxaliplatin cold-sensitivity sentences and patient steps, and the nadir timing for docetaxel (median day 7), paclitaxel (median day 11), doxorubicin (days 10 to 14), cyclophosphamide (weeks 1 and 2) and carboplatin (median day 21). For oxaliplatin regimens, whose label gives no nadir timing, Frostline uses the CDC's 7 to 12 days.

The respiratory outlook fits a straight line to the logarithm of the last three published weeks and extends it three weeks, because on infusion day the newest CDC week is two weeks old and the low white-cell days fall mostly in the following week. A week counts as High when the projection crosses the state's High line, set halfway between the median percentage in weeks the CDC rated Moderate and in weeks it rated High. The back-test sets each season's lines from the other season, so no season is scored with lines learned from itself.

## Challenges we ran into

The respiratory data source I first planned to use, the ILINet flu surveillance feed through the Delphi Epidata API, stopped serving data after September 2026, so I switched to the CDC's newer acute respiratory illness levels. Those only start in October 2025, which limits the back-test to one full season plus this season so far.

The harder challenge was honesty about the outlook. The back-test showed that the simple December to February rule caught more High weeks last season, when respiratory illness peaked right on schedule, while the trend outlook caught more this season, when several states turned High in November. Rather than hide that, the accuracy tab shows both seasons, and the calendar always prefers the CDC's real rating over the projection.

I also could not find a published temperature at which oxaliplatin symptoms start in patients, so instead of inventing one, the comfort line starts at freezing and the patient moves it.

## Accomplishments that we're proud of

Every step a patient sees is a sentence from an FDA label or a CDC page, linked to its source, and every number on the screen comes from live public data or from my own back-test. The back-test covers all 50 states and Washington, DC, on 1,832 state-weeks, scored against the CDC's own ratings rather than a label I made up. The whole tool runs in the browser with no account and nothing stored.

## What we learned

I learned how much timing matters in cancer care: the same cold afternoon is harmless one week and painful the next, depending on where it falls in a treatment cycle. I learned to read FDA drug labels and to tell the difference between a stated range and a median. And I learned that a good baseline is worth testing against: "flu peaks from December to February" turned out to be a strong rule in a normal season and a weak one in an early season.

## What's next

I would like to show Frostline to oncology nurses and patient educators to check the wording and the regimen list, add more regimens whose labels give nadir timing, and add a reminder option that alerts a caregiver the evening before a frost day or a shield day. With more seasons of CDC data, the outlook can be retested and possibly replaced by a better model; a logistic model I tried ranked weeks well (area under the curve 0.94 this season and 0.69 last season), but I have not yet compared it fairly with the trend, so I kept the simple trend for now.

## Built with

javascript, html, css, svg, python, pandas, openfda, cdc-data-api, open-meteo, github-pages
