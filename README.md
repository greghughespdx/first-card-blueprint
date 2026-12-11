# First Card Blueprint

A plain-language credit-building guide for first-time cardholders. 

Young people get excited about their brand-new first credit card, but often don't fully understand how it actually works. There are a number of common myths and misunderstandings, so I built this guide to help explain and to allow the user to actually run the numbers in a teaching simulator. It covers payment history, the 30% and 10% utilization thresholds, statement balance vs. current balance timing, 0% intro APR offers, and the myth that carrying a balance helps your score. It also includes a 12-month FICO score simulator. 

**Important:** Exactly how FICO scores are calculated isn't public information. This calculator is based on information that the CFPB and FICO have published publicly. 

**Link:** https://first-card-blueprint.vercel.app

## Layout

- `site/`: the shared static source (`index.html`, `style.css`, `app.js`). It doesn't use browser storage.
- `hosted/storage-local.js`: a small adapter that remembers the visitor's credit limit, spending, APR, and intro months in `localStorage`. Only the hosted build includes it.
- `scripts/build.sh`: copies `site/` into `dist/` and injects the adapter at the `<!--STORAGE_ADAPTER-->` marker.
- `vercel.json`: tells Vercel to run the build and serve `dist/`.

Without the adapter, the page still works: values stay in memory, and the "Save or load my numbers" box gives a settings code (`limit-spend-apr-intro`, e.g. `2500-150-19.5-9`) and, in a top-level window, a `?card=` link that restores them.

## Run locally

```sh
sh scripts/build.sh
python3 -m http.server 8000 -d dist
```

No dependencies. Chart.js and fonts load from CDNs.

## Disclaimer

The simulator is an educational model, not the real FICO formula. Sources are listed at the bottom of the page.
