import csv
from datetime import date, timedelta
from math import isfinite


def load_csv(path):
    with open(path, newline="", encoding="utf-8-sig") as stream:
        reader = csv.DictReader(stream)
        headers = reader.fieldnames or []
        if len(set(headers)) != len(headers) or any(not h.strip() for h in headers):
            raise ValueError("CSV needs unique, non-empty column names")
        rows = list(reader)
    if not rows or any(None in row for row in rows):
        raise ValueError("Expected a non-empty CSV with consistent column counts")
    return rows


def field(row, key):
    value = (row.get(key) or "").strip()
    if not value:
        raise ValueError(f"Missing value for {key}")
    return value


def number(row, key):
    value = float(field(row, key))
    if not isfinite(value) or value < 0:
        raise ValueError(f"{key} must be finite and non-negative")
    return value


def features(task, rows):
    if task.kind == "text":
        return [field(row, "text") for row in rows]
    result = []
    for row in rows:
        values = [number(row, key) for key in task.numeric]
        if "stage_budget_days" in task.numeric:
            budget = number(row, "stage_budget_days")
            if budget == 0:
                raise ValueError("stage_budget_days must be positive")
            if task.kind == "class" and number(row, "stage_age_days") >= budget:
                raise ValueError("Delay forecasts require a snapshot before the deadline")
        if task.kind == "share" and values[0] == 0:
            raise ValueError(f"{task.numeric[0]} must be positive for a share forecast")
        result.append(values + [field(row, key) for key in task.categories])
    return result


def targets(task, rows):
    if task.kind == "anomaly":
        return None
    if task.labels:
        values = [field(row, task.target) for row in rows]
        if set(values) - set(task.labels):
            raise ValueError(f"{task.target} must be one of {', '.join(task.labels)}")
        return values
    values = [number(row, task.target) for row in rows]
    if task.kind == "share" and any(value > 1 for value in values):
        raise ValueError(f"{task.target} must be between 0 and 1")
    return values


def temporal_split(rows, task):
    # Reserve the newest fifth of unique observation dates and exclude any
    # overlapping projects or outcomes unavailable at the start of that period.
    dates = [date.fromisoformat(field(r, "as_of")) for r in rows]
    ids = [field(r, "project_id") for r in rows]
    unique = sorted(set(dates))
    if len(unique) < 2:
        raise ValueError("Need at least two distinct as_of dates")
    cutoff = unique[min(len(unique) - 1, len(unique) * 4 // 5)]
    held_projects = {project for project, day in zip(ids, dates) if day >= cutoff}
    train, test = [], []
    for row, day, project in zip(rows, dates, ids):
        known = date.fromisoformat(field(row, "outcome_known_on")) if task.target else day
        if known < day:
            raise ValueError("outcome_known_on precedes as_of")
        if task.kind == "share" and known < day + timedelta(days=30):
            raise ValueError("A 30-day outcome needs a full observation window")
        if day >= cutoff:
            test.append(row)
        elif project not in held_projects and known < cutoff:
            train.append(row)
    if len(train) < 8 or len(test) < 2:
        raise ValueError("Need at least 8 eligible training rows and 2 later holdout rows from separate projects")
    return train, test, cutoff.isoformat()
