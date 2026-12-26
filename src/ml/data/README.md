# Data (not committed)

Run `python scripts/download_data.py` from `src/ml`. It downloads what the sites allow and lists the rest; download those
files from the official pages in a browser and put them into `src/ml/data/raw/` (this folder is ignored by Git).
The script writes `data/raw/MANIFEST.json` with the size and SHA-256 of each file. The training script records the SHA-256 of each file in `artifacts/metrics.json`.

| ID | Dataset | Official page | Licence | Expected file |
|---|---|---|---|---|
| D1 | SMS Phishing Dataset for Machine Learning and Pattern Recognition (Mishra & Soni, 2022) | https://data.mendeley.com/datasets/f45bkkt8pr/1 | CC BY 4.0 | `Dataset_5971.csv` (columns LABEL, TEXT, ...) |
| D2 | SMS Spam Collection (Almeida & Gómez Hidalgo, 2011) | https://archive.ics.uci.edu/dataset/228/sms+spam+collection | CC BY 4.0 | `SMSSpamCollection` (tab-separated) |
| D3 | Smishing Dataset I, Smishtank.com (Timko & Rahman, 2024) | https://smishtank.com, menu Dataset | to be confirmed with the authors | `smishtank.csv` or `smishtank.xlsx` (text column) |

Relabelled source spam (guideline codes F1–F4 / N1–N3 / U in `docs/dataset-plan.md`) goes to
`data/relabels.csv` with columns `text_sha256,label` (0 or 1; U rows are left out). This file contains no
message text and can be committed.
