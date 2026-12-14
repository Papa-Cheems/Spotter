# Spotter

A web-based system that predicts whether a room on one PLM floor (GV 302 to GV 307) is empty. For each room it shows a vacancy probability as a percentage, together with the room's posted class schedule in a calendar-style view for the next 7 days. Users can also report whether a room is in use, similar to traffic reports in Waze, without creating an account.

> **Status: MVP prototype.** The model is trained on a **synthetic** dataset, so its predictions are placeholders until real schedule and report data are collected.

## Why

The schedules posted on room doors are often not followed, so a room that looks occupied may be empty and the other way around. The only way to be sure is to walk from room to room.

## How it works

1. The **model** (Random Forest or Logistic Regression, still being compared) takes a room, day, hour, and whether a class is scheduled, and returns the chance the room is occupied.
2. The **backend** loads the saved model, builds the inputs from the schedule and report data, and returns `vacancy_pct = (1 - P(occupied)) x 100`.
3. The **frontend** shows the percentage and the room's schedule, and lets users submit reports.

## Limitations

- Covers one floor of one building (GV 302 to GV 307).
- Trained on synthetic data; no real-time sensing, so a displayed percentage is an estimate, not a guarantee.
- Does not handle room reservations.
- Anonymous reporting (no accounts) can only discourage, not fully prevent, duplicate or false reports.
- Predictions several days ahead rely on schedules and past patterns only.
