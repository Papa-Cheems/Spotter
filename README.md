# Spotter

A web-based system that predicts whether a room on one PLM floor (GV 302 to GV 307) is empty. For each room it shows a vacancy probability as a percentage, together with the room's posted class schedule in a calendar-style view for the next 7 days. Users can also report whether a room is in use, similar to traffic reports in Waze, without creating an account.

> **Status: MVP prototype.** The model is trained on a **synthetic** dataset, so its predictions are placeholders until real schedule and report data are collected.

## Why

The schedules posted on room doors are often not followed, so a room that looks occupied may be empty and the other way around. The only way to be sure is to walk from room to room.

## How it works

1. The **model** (Random Forest or Logistic Regression, still being compared) takes a room, day, hour, and whether a class is scheduled, and returns the chance the room is occupied.
2. The **backend** loads the saved model, builds the inputs from the schedule and report data, and returns `vacancy_pct = (1 - P(occupied)) x 100`.
3. The **frontend** shows the percentage and the room's schedule, and lets users submit reports.

## Quick start (run the model service)

Tested with Python 3.14. Any recent Python works as long as it can install the scikit-learn version in `requirements.txt`.

```bash
git clone <repo-url>
cd room-vacancy

python -m venv .venv
.venv\Scripts\activate            # Windows
# source .venv/bin/activate       # Mac / Linux

pip install -r requirements.txt
python app_example.py
```

The app starts on `http://127.0.0.1:5000`. To switch models, change `MODEL_FILE` near the top of `app_example.py` to `room_model_lr_v1.joblib` or `room_model_rf_v1.joblib`.

**scikit-learn version:** the model files only load correctly with the same scikit-learn version that saved them. If you see `InconsistentVersionWarning` or an `AttributeError` when loading, the versions don't match. See Troubleshooting below.

## Try it

Health check: open `http://127.0.0.1:5000/health` in a browser.

Prediction (PowerShell):

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:5000/predict -Method Post -ContentType "application/json" -Body '{"room":"GV 302","day_of_week":"Mon","hour":9,"scheduled":1,"class_hour":2}'
```

Prediction (curl, Mac / Linux):

```bash
curl -X POST http://127.0.0.1:5000/predict -H "Content-Type: application/json" \
  -d '{"room":"GV 302","day_of_week":"Mon","hour":9,"scheduled":1,"class_hour":2}'
```

Example response (numbers depend on the trained model):

```json
[{"room": "GV 302", "hour": 9, "occupied_prob": 0.81, "vacancy_pct": 19.1}]
```

Send a list of records to get a whole floor in one request. The full input description is in [`docs/MODEL_HANDOFF.md`](docs/MODEL_HANDOFF.md).

## Retraining the model

1. Open `ml/train_room_model.ipynb` in Google Colab.
2. In the first cell, install the same scikit-learn version as `requirements.txt` (`!pip install scikit-learn==1.10.0`), then choose Runtime, then Restart session.
3. Upload `plm_room_occupancy_synthetic.csv` (or your real data with the same columns) to the Colab Files panel.
4. Run all cells and check the results tables and charts.
5. Check that the export cell prints the expected scikit-learn version, then download the files.
6. Put the `.joblib` files and `model_info_v1.json` in `models/` (bump the version in the file names when you retrain, for example `v2`).

## Dataset

The data is simulated by `ml/generate_dataset.py` (fixed random seed): 6 rooms, Monday to Friday, hourly slots from 7:00 to 19:00, 12 weeks. Occupancy labels come from rules written in that script, so results on this data show that the pipeline works, not how accurate the system is on real rooms. Swap in real data when available.

## Current results (synthetic data)

From the first training run, on the held-out last three weeks:

| | Accuracy | F1 | Log loss |
|---|---|---|---|
| Schedule-only rule | 0.797 | 0.847 | n/a |
| Logistic Regression | 0.826 | 0.868 | 0.462 |
| Random Forest | 0.831 | 0.868 | 0.422 |

## Troubleshooting

| Problem | Fix |
|---|---|
| `Can't find ...joblib` | Check the file name (browsers add `(1)` to repeated downloads; Windows can hide extensions). The error lists the `.joblib` files it found. Update `MODEL_FILE` to match. |
| `InconsistentVersionWarning` or `AttributeError ... _RemainderColsList` | scikit-learn version mismatch. Install the version from `requirements.txt`, or retrain in Colab with your local version. |
| `400` with `day_of_week must be one of...` | The input failed validation. The message says which field to fix. |
| Colab still shows the old scikit-learn version | Restart the session after the install cell (Runtime, then Restart session), then run the notebook again. |

## Limitations

- Covers one floor of one building (GV 302 to GV 307).
- Trained on synthetic data; no real-time sensing, so a displayed percentage is an estimate, not a guarantee.
- Does not handle room reservations.
- Anonymous reporting (no accounts) can only discourage, not fully prevent, duplicate or false reports.
- Predictions several days ahead rely on schedules and past patterns only.
