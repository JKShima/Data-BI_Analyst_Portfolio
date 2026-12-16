# Meta Ads and CRM report

**[View the live demo](https://jkshima.github.io/Data-BI_Analyst_Portfolio/meta-ads-crm-report/)**

![Report with spend, leads and cost per lead](preview.png)

An interactive web report that matches the spend on each Meta ad with the status of its leads in the CRM. An n8n workflow generates it from a spreadsheet as a single HTML page.

This example covers Meta Ads. I build the same report for Google Ads, LinkedIn Ads and TikTok Ads, using Supermetrics and Dataslayer as data connectors.

## Who uses it

- **Marketing** sees which programs, campaigns and ads bring qualified leads, and at what cost.
- **Sales** sees how many leads are waiting for a first contact and which campaigns bring leads that enroll.

My role is to build and maintain the reports, and to use the results to help the marketing team optimize the campaigns they run.

**All data in this repository is fictional.** Programs, campaigns and figures are invented by `generate_data.py`.

## What it shows

- Spend, leads and cost per lead, with trends by day
- How many ad leads reached the CRM, and what happened to them
- Cost per enrollment and share of qualified leads
- Sortable tables by program, campaign and ad, with filters that update the whole page

## How it works

1. Supermetrics and Dataslayer load ad platform data into a Google Sheet, one row per ad per day, with CRM statuses.
2. An n8n Code node (`n8n_report_en.js`) cleans the rows, stores repeated text once to keep the page small, and returns the HTML.
3. A webhook serves the page. Filters, tables and Chart.js charts recalculate in the browser.

Ratios such as CTR, CPC and cost per lead are calculated from totals, not by averaging daily values.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Portfolio page with the report embedded |
| `report.html` | The generated report |
| `n8n_report_en.js` | Code for the n8n node |
| `generate_data.py` | Creates the fictional dataset |
| `build_report.js` | Runs the n8n code locally and writes `report.html` |
| `meta_ds_fake.csv`, `meta_ds_fake.xlsx` | The fictional dataset |

## Run it locally

Requires Python 3 and Node.js. To view the existing report, just open `index.html`.

```bash
pip install openpyxl
python generate_data.py
node build_report.js
```

To use it in n8n, import `meta_ds_fake.xlsx` into Google Sheets, read the "Meta DS" tab with a Google Sheets node, paste `n8n_report_en.js` into a Code node (Run Once for All Items), and send its `html` output to a Respond to Webhook node.
