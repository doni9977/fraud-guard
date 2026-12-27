#!/usr/bin/env bash
# Full ML run on a new machine (macOS / Linux). Run from src/ml:  bash run_training.sh
set -euo pipefail
cd "$(dirname "$0")"
PY=${PYTHON:-python3}
[ -d .venv ] || "$PY" -m venv .venv
source .venv/bin/activate
pip install -q --upgrade pip
pip install -q -r requirements.txt

echo "== 1. Tests"
pytest -q

echo "== 2. Datasets"
if ! python scripts/download_data.py; then
  echo "Put the missing files into src/ml/data/raw/ (see messages above) and run this script again."
  exit 1
fi

echo "== 3. Training and evaluation"
D3=""
[ -f data/raw/smishtank.csv ] && D3="--d3 data/raw/smishtank.csv"
[ -f data/raw/smishtank.xlsx ] && D3="--d3 data/raw/smishtank.xlsx"
REL=""
[ -f data/relabels.csv ] && REL="--relabels data/relabels.csv"
python -m fraudguard_ml.train --d1 data/raw/Dataset_5971.csv --d2 data/raw/SMSSpamCollection $D3 $REL --out artifacts \
  2>&1 | tee artifacts-train.log

echo "== Done: artifacts/metrics.json , artifacts/model.joblib, artifacts/history.csv (commit all three)"
