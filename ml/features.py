import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"]
FIRST_HOUR, LAST_HOUR = 7, 18

CATEGORICAL = ["day_of_week", "room", "prev_slot_report"]
NUMERIC = ["hour", "scheduled", "class_hour", "is_exam_week"]
FEATURES = CATEGORICAL + NUMERIC

DEFAULTS = {"class_hour": 0, "is_exam_week": 0, "prev_slot_report": -1}

def make_preprocessor():
    return ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL),
        ("num", "passthrough", NUMERIC),
    ])

def to_frame(records):
    if not isinstance(records, list) or not records:
        raise ValueError("Send a non-empty list of records.")
    if not all(isinstance(r, dict) for r in records):
        raise ValueError("Each record must be a JSON object / dict.")

    df = pd.DataFrame(records)
    for col, default in DEFAULTS.items():
        if col not in df.columns:
            df[col] = default
        df[col] = df[col].fillna(default)

    missing = [c for c in FEATURES if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required field(s): {', '.join(missing)}")
    df = df[FEATURES].copy()

    try:
        for col in NUMERIC + ["prev_slot_report"]:
            df[col] = df[col].astype(int)
    except (TypeError, ValueError):
        raise ValueError("hour, scheduled, class_hour, is_exam_week and "
                         "prev_slot_report must be whole numbers.")

    bad_days = sorted(set(df["day_of_week"]) - set(DAYS))
    if bad_days:
        raise ValueError(f"day_of_week must be one of {DAYS}; got {bad_days}")
    if not df["hour"].between(FIRST_HOUR, LAST_HOUR).all():
        raise ValueError(f"hour must be between {FIRST_HOUR} and {LAST_HOUR}")
    if not df["scheduled"].isin([0, 1]).all():
        raise ValueError("scheduled must be 0 or 1")
    if not df["is_exam_week"].isin([0, 1]).all():
        raise ValueError("is_exam_week must be 0 or 1")
    if not df["prev_slot_report"].isin([-1, 0, 1]).all():
        raise ValueError("prev_slot_report must be -1 (no report), 0, or 1")
    if (df["class_hour"] < 0).any():
        raise ValueError("class_hour must be 0 or higher")
    return df

def predict(model, records):
    X = to_frame(records)
    occupied_col = list(model.classes_).index(1)
    p_occupied = model.predict_proba(X)[:, occupied_col]
    return [
        {"occupied_prob": round(float(p), 3),
         "vacancy_pct": round(float((1 - p) * 100), 1)}
        for p in p_occupied
    ]
