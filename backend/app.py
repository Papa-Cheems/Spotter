
from flask import Flask, request, jsonify, render_template
import joblib
import sys
from pathlib import Path
from datetime import date, timedelta

# project root directory location
BASE_DIR = Path(__file__).resolve().parent.parent

# direct py to the model
sys.path.insert(0, str(BASE_DIR))

from ml.features import predict

# initializes flask
app = Flask(__name__)

# loads the trained model
MODEL_PATH = BASE_DIR / "models" / "room_model_lr_v1.joblib"
model = joblib.load(MODEL_PATH)

# available rooms
ALLOWED_ROOMS = [
    "GV 302", "GV 303", "GV 304",
    "GV 305", "GV 306", "GV 307"
]


@app.route("/")
def home():
    return render_template("welcome.html")


@app.route("/rooms")
def rooms():
    return render_template("index.html")


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/api/predict", methods=["POST"])
def predict_room():
    try:
        records = request.get_json()
        results = predict(model, records)

        return jsonify({
            "predictions": [
                {
                    "room": record["room"],
                    "day_of_week": record["day_of_week"],
                    "hour": record["hour"],
                    **result
                }
                for record, result in zip(records, results)
            ]
        })

    except (ValueError, TypeError, KeyError) as error:
        return jsonify({
            "error": str(error)
        }), 400


@app.route("/api/predict/week", methods=["POST"])
def predict_week():
    try:
        # gets the request data
        data = request.get_json()

        if not isinstance(data, dict):
            return jsonify({"error": "Invalid JSON body."}), 400

        # gets the date, number of days, rooms, and schedule
        start_date = date.fromisoformat(data["start_date"])
        days = data["days"]
        rooms = data["rooms"]
        schedule = data["schedule"]

        # checks if requested days are valid
        if type(days) is not int or not 1 <= days <= 7:
            return jsonify({"error": "days must be between 1 and 7."}), 400

        # checks if requested rooms are valid
        if not isinstance(rooms, list) or not rooms:
            return jsonify({"error": "rooms must be a non-empty list."}), 400

        if len(rooms) != len(set(rooms)):
            return jsonify({"error": "Duplicate rooms are not allowed."}), 400

        if any(room not in ALLOWED_ROOMS for room in rooms):
            return jsonify({"error": "Invalid room."}), 400

        # checks if the schedule is complete
        if data.get("schedule_complete") is not True:
            return jsonify({"error": "Schedule must be marked complete."}), 400

        if not isinstance(schedule, list):
            return jsonify({"error": "schedule must be a list."}), 400

        # gets the exam dates
        exam_dates = data.get("exam_dates", [])

        if not isinstance(exam_dates, list):
            return jsonify({"error": "exam_dates must be a list."}), 400

        for exam_date in exam_dates:
            date.fromisoformat(exam_date)

        # organizes the schedule for easier lookup
        schedule_lookup = {}

        for item in schedule:
            if not isinstance(item, dict):
                return jsonify({"error": "Invalid schedule entry."}), 400

            schedule_date = date.fromisoformat(item["date"])
            room = item["room"]
            hour = item["hour"]
            class_hour = item["class_hour"]

            # checks if schedule date is within requested dates
            if not start_date <= schedule_date < start_date + timedelta(days=days):
                return jsonify({"error": "Schedule date is outside requested period."}), 400

            # checks if schedule room is valid
            if room not in rooms:
                return jsonify({"error": "Invalid schedule room."}), 400

            # checks if schedule hour is valid
            if type(hour) is not int or not 7 <= hour <= 18:
                return jsonify({"error": "Invalid schedule hour."}), 400

            if type(class_hour) is not int or class_hour < 1:
                return jsonify({"error": "Invalid class_hour."}), 400

            key = (schedule_date, room, hour)

            if key in schedule_lookup:
                return jsonify({"error": "Duplicate schedule entry."}), 400

            schedule_lookup[key] = class_hour

        # prepares the records for the ML model
        records = []
        metadata = []

        # generates the requested dates
        for offset in range(days):
            current_date = start_date + timedelta(days=offset)

            # skips saturday and sunday
            if current_date.weekday() >= 5:
                continue

            for room in rooms:
                # generates hourly slots from 7am to 6pm
                for hour in range(7, 19):

                    # gets the class hour if a class is scheduled
                    class_hour = schedule_lookup.get(
                        (current_date, room, hour), 0
                    )

                    records.append({
                        "day_of_week": current_date.strftime("%a"),
                        "room": room,
                        "hour": hour,
                        "scheduled": int(class_hour > 0),
                        "class_hour": class_hour,
                        "is_exam_week": int(
                            current_date.isoformat() in exam_dates
                        ),
                        "prev_slot_report": -1
                    })

                    # stores the date and room information for the response
                    metadata.append({
                        "date": current_date.isoformat(),
                        "room": room,
                        "hour": hour
                    })

        # checks if the requested dates contain weekdays
        if not records:
            return jsonify({"error": "No weekdays in requested period."}), 400

        # generates predictions using the ML model
        results = predict(model, records)

        # combines room information with prediction results
        predictions = [
            {**info, **result}
            for info, result in zip(metadata, results)
        ]

        return jsonify({
            "message": "Weekly predictions generated successfully.",
            "prediction_type": "synthetic_model_estimates",
            "total_predictions": len(predictions),
            "predictions": predictions
        })

    except (ValueError, TypeError, KeyError) as error:
        return jsonify({
            "error": str(error)
        }), 400


if __name__ == "__main__":
    app.run()
