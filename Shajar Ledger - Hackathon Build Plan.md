# Shajar Ledger: Hackathon Build Plan

**One line:** Factories fund tree planting. A satellite checks the trees every quarter. Farmers are paid only while the trees are alive. The factory's own emission claims are checked on the same ledger.

Based on the deck "Shajar Ledger.pptx". Team: Baneen Raza, Ayesha Maryam, Neha Shoaib, Shiza Tariq.

---

## 1. What we are building for the hackathon

A small working web app that shows the whole story in a 3-minute demo:

1. A factory funds a plot (8,000 trees, PKR 250 per tree to plant).
2. The app pulls Sentinel-2 imagery for the plot polygon and computes one greenness number (NDVI) per quarter.
3. A greenness of 0.35 or more means the trees are alive, so the farmer is paid PKR 100 per tree. Below 0.35 the payout is held back.
4. A second screen compares a factory's claim ("we cut emissions by 30%") with Climate TRACE data (-0.2%) and flags the contradiction.

The deck's numbers are the demo script. The real Kotri 22-acre plot gives the sequence Feb 0.59 (paid PKR 800,000), May 0.20, Aug 0.31, Nov 0.29 (held back).

### Scope

| Must have (the demo) | Should have | Skip, put on the roadmap slide |
|---|---|---|
| Plot polygon in, quarterly NDVI out | Map showing the plot and its NDVI tiles | Random forest model (say honestly: "simple rule pays until the model beats it by 15% F1") |
| Alive / not alive rule (>= 0.35) | Farmer view with earnings | Real mobile-wallet payouts (simulate them) |
| Ledger: payout, held back, 10% fee | Overlap check for land sold twice | Carbon-credit registration |
| Claim check against Climate TRACE | Drone / phone photo tree counting | Multi-factory onboarding, auth |
| Input validation + automated tests | | |

---

## 2. Architecture

```
Plot polygon (GeoJSON)
      |
      v
Google Earth Engine (Python API)
  Sentinel-2 SR Harmonized -> cloud mask (SCL band) -> quarterly median
  NDVI = (B8 - B4) / (B8 + B4) -> mean over plot
      |
      v
Rule engine:  NDVI >= 0.35 ? alive : not alive
      |
      v
Ledger (SQLite):  payout = trees x PKR 100 if alive, else held back
                  fee    = 10% of payout charged to the factory
      |
      v
Web app:  Factory view | Farmer view | Claim check

Climate TRACE facility CSV -> claim check (claimed % vs real % change)
```

### Tech choices (the lazy, reliable set)

- **App:** Streamlit. One Python file per page, built-in charts and maps (`st.map`, `st.line_chart`), no separate frontend. A React frontend is not worth the time in a hackathon.
- **Satellite:** `earthengine-api` with `COPERNICUS/S2_SR_HARMONIZED`. Mask clouds with the `SCL` band (drop classes 3, 8, 9, 10, 11). Use a quarterly median composite to get clean pixels.
- **Storage:** SQLite through the standard `sqlite3` module.
- **Emissions data:** download the Climate TRACE facility CSV once and read it with pandas. No live API is needed.
- **Tests:** `pytest`. The deck says 26 tests pass, so aim for similar coverage of the rule engine, ledger and validation.

---

## 3. Data model

| Table | Columns |
|---|---|
| `plots` | id, farmer_id, factory_id, geojson, acres, trees, planted_on |
| `readings` | id, plot_id, quarter, ndvi, cloud_free_pixels, source ("sentinel-2") |
| `payouts` | id, plot_id, quarter, status (paid / held), amount_pkr, fee_pkr |
| `factories` | id, name, zone (Korangi / SITE / Port Qasim) |
| `claims` | id, factory_id, claimed_cut_pct, data_cut_pct, flagged |

### Core rules

- Planting grant = trees x 250 (paid once, up front).
- Quarterly payout = trees x 100 if NDVI >= 0.35, else PKR 0 (held back).
- Shajar fee = 10% of each released payout.
- Claim flagged when |claimed cut - data cut| exceeds a set gap (for example 5 points).
- Worked check: 8,000 x 100 = PKR 800,000 per quarter, PKR 3.2M a year, PKR 320,000 a year to Shajar.

---

## 4. Screens

1. **Factory dashboard:** plots funded, total paid, total held back, fee owed, a flag for any plot below 0.35.
2. **Plot detail:** map with the polygon, an NDVI line across quarters with the 0.35 threshold drawn on it, and the payout status per quarter.
3. **Farmer view:** simple earnings list: "Feb PKR 800,000 paid; May held back, trees look unhealthy".
4. **Claim check:** the factory's claim next to Climate TRACE numbers (295,150 to 294,460 t CO2e, -0.2%) with a red "contradiction flagged" banner.

---

## 5. Validation and safety (the "5 impossible inputs" the deck mentions)

Reject with a clear message:

1. Negative or zero tree count.
2. Polygon outside Sindh / not a valid closed polygon.
3. Tree count that is impossible for the area (for example more than about 450 trees per acre; the deck's plot is about 364 per acre).
4. Claimed emission cut below 0% or above 100%.
5. A new polygon that overlaps an existing plot (this is the "land sold twice" case).

Add tests for all five, plus the threshold edge case (exactly 0.35 pays).

---

## 6. Task split (from the roles in the deck)

| Person | Owns | Deliverable |
|---|---|---|
| Ayesha Maryam | Satellite pipeline | `ndvi.py`: polygon + quarter -> NDVI, with cached results |
| Neha Shoaib | App and tests | Streamlit pages, rule engine, validation, pytest suite |
| Baneen Raza | Strategy, pilot story, claim check | Climate TRACE comparison, demo script, pitch |
| Shiza Tariq | Factories, farmers, field data | Plot polygons, sample farmers/factories, field-visit evidence for the demo |

### Timeline (assumes a 24 to 48 hour event; scale to fit)

| Block | Goal |
|---|---|
| Hours 0-3 | Repo, Earth Engine auth, one NDVI number for the Kotri polygon. Agree on the DB schema. |
| Hours 3-10 | NDVI per quarter, rule engine, ledger, Climate TRACE comparison, first tests. |
| Hours 10-18 | All four screens, validation, overlap check. |
| Hours 18-22 | Cache real results to JSON, polish the demo path, rehearse. |
| Last 2 hours | Freeze code. Record a backup demo video. Final slides. |

---

## 7. Demo script (3 minutes)

1. **Problem (20 s):** "Factories pay for trees. Nobody checks that they are alive."
2. **Plot (40 s):** open the Kotri plot, show Feb NDVI 0.59, PKR 800,000 paid.
3. **Proof (50 s):** step through May 0.20, Aug 0.31, Nov 0.29 and show the payouts held back.
4. **Claim check (40 s):** "We cut emissions by 30%" vs data showing 0.2%. Flagged.
5. **Business (20 s):** 10% fee, PKR 0.82M per factory per year, 20 factories gives PKR 16M.
6. **Ask (10 s):** PKR 2M for a 1-factory, 5-farmer pilot.

---

## 8. Risks and fallbacks

| Risk | Fallback |
|---|---|
| Earth Engine auth or quota fails during the demo | Precompute all readings, save them as JSON, and have the app read the cache. Live mode is a toggle. |
| Cloudy quarter has no clean pixels | Widen the date window; show "insufficient data, payout deferred" rather than a false number. |
| Judges ask "isn't NDVI just any green, such as weeds or crops?" | Answer honestly: the greenness rule is a first version. Field visits in the pilot check every verdict, and the model is only adopted if it beats the rule by 15% F1. |
| Wi-Fi is down | Run fully offline from the cache, with a backup demo video. |
| Climate TRACE has no data for a chosen facility | Pick the facility in advance and keep its CSV rows in the repo. |

---

## 9. Judging checklist

- [ ] Live or cached demo works end to end with no manual edits
- [ ] Real data shown (Sentinel-2, Climate TRACE), not mock numbers
- [ ] The 5 invalid inputs are rejected and tests pass
- [ ] Revenue model and market size (TAM PKR 12.8B, SAM 3.6B, SOM 16M) ready for questions
- [ ] The honest gap stated: model accuracy is not yet measured
- [ ] Sources cited: ESA Sentinel-2, Climate TRACE, Uganda trial (Science 2017), EU CBAM Reg. 2023/956, Pakistan carbon-market guidelines (Dec 2024)
