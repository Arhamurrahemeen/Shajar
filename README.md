# Shajar Ledger

Factories fund tree planting. A satellite checks the trees every quarter. Farmers are paid only while the trees are alive.

[Watch the 40-second demo](demo-video/shajar-demo.mp4)

## What it does

- **Factory dashboard:** plots funded, total paid to farmers, payouts held back and the 10% Shajar fee. It also shows the factory's yearly emissions (Climate TRACE) and how many trees, how much land and how much money it would take to offset a chosen share of them.
- **Plot view:** the Kotri plot (22 acres, 8,000 trees) on satellite imagery, its greenness (NDVI) for each quarter from Sentinel-2, and a quarterly ledger. Greenness of 0.35 or more counts as alive and releases PKR 800,000 to the farmer. Below that, the payout is held back.
- **Check land:** pick a registered plot or mark any land on the map and see its greenness quarter by quarter, with the images each value came from.
- **Farmer view:** which factories want trees, the farmer's offers, and whether the trees look healthy. Available in English and Urdu.

## Run it

Needs Node.js 20 or newer.

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000 and sign in with one of the demo accounts. The password for every account is `demo123`.

| Username | Role |
| --- | --- |
| `gulahmed` | Factory: Gul Ahmed Power Project |
| `kotri` | Farmer: Kotri, 22 acres (the real satellite plot) |

The login page lists the other demo factories and farmers.

Set `SESSION_SECRET` for any deployment. Without it the app uses a development secret, and anyone could forge a login cookie.

## Other commands

```bash
npm test             # rule engine and ledger tests (Vitest)
npm run fetch-ndvi   # re-fetch Kotri's Sentinel-2 readings into lib/kotri-ndvi.json
npm run build        # production build
```

## Data

- Satellite imagery: Sentinel-2 L2A through Microsoft Planetary Computer. Readings are cached in `web/lib/kotri-ndvi.json`, so the app also works offline.
- Emissions: Climate TRACE facility estimates.

## Demo video

`demo-video/shajar-demo.mp4` is a 40-second walkthrough of the app with subtitles. The plan behind the project is in [Shajar Ledger - Hackathon Build Plan.md](Shajar%20Ledger%20-%20Hackathon%20Build%20Plan.md).

## Team

Baneen Raza, Ayesha Maryam, Neha Shoaib, Shiza Tariq, Muhammad Arham.
