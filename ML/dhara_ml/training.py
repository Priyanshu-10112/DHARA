from collections import Counter
from pathlib import Path
import os
import tempfile

import joblib
import numpy as np
import sklearn
from sklearn.metrics import accuracy_score, brier_score_loss, f1_score, mean_absolute_error

from .data import features, targets, temporal_split
from .models.catalog import TASKS
from .models.estimators import build_estimator


def matrix(task, rows):
    data = features(task, rows)
    return np.asarray(data, dtype=object) if task.categories else data


def evaluate(task, estimator, x, actual, train_y):
    if task.kind == "anomaly":
        scores = -estimator.decision_function(x)
        return {"flagged_for_review": int((scores > 0).sum()),
                "median_review_score": float(np.median(scores))}
    predicted = estimator.predict(x)
    if task.kind == "text":
        matched = estimator.steps[0][1].transform(x).getnnz(axis=1) > 0
        predicted = np.where(matched, predicted, "__unclassified__")
    if task.labels:
        majority = Counter(train_y).most_common(1)[0][0]
        metrics = {"accuracy": float(accuracy_score(actual, predicted)),
                   "majority_baseline_accuracy": actual.count(majority) / len(actual),
                   "macro_f1": float(f1_score(actual, predicted, labels=list(task.labels),
                                              average="macro", zero_division=0)),
                   "holdout_class_counts": dict(Counter(actual))}
        if task.kind == "text":
            metrics["vocabulary_coverage"] = float(matched.mean())
        if task.kind == "class":
            index = list(estimator.classes_).index("1")
            metrics["brier_score"] = float(brier_score_loss(
                [int(y) for y in actual], estimator.predict_proba(x)[:, index]))
        return metrics
    return {"mae": float(mean_absolute_error(actual, predicted)),
            "median_baseline_mae": float(mean_absolute_error(actual, [np.median(train_y)] * len(actual)))}


def train(name, rows):
    task = TASKS[name]
    train_rows, holdout, cutoff = temporal_split(rows, task)
    x, y = matrix(task, train_rows), targets(task, train_rows)
    if task.labels and set(y) != set(task.labels):
        raise ValueError("Training split needs records from each supported class")
    estimator = build_estimator(task)
    estimator.fit(x, y)
    metrics = evaluate(task, estimator, matrix(task, holdout), targets(task, holdout), y)
    report = {"task": name, "holdout_start": cutoff, "train_rows": len(train_rows),
              "holdout_rows": len(holdout), "excluded_rows": len(rows) - len(train_rows) - len(holdout),
              "metrics": metrics}
    return {"format": 1, "sklearn": sklearn.__version__, "task": name,
            "estimator": estimator, "report": report}


def save(model, output):
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as temp:
        temporary = Path(temp.name)
    try:
        joblib.dump(model, temporary, compress=3)
        os.replace(temporary, output)
    finally:
        temporary.unlink(missing_ok=True)


def load_model(path):
    model = joblib.load(path)
    if model["format"] != 1 or model["sklearn"] != sklearn.__version__:
        raise ValueError("Use the model format and scikit-learn version used for training")
    return model


def predict(model, rows):
    task = TASKS[model["task"]]
    estimator = model["estimator"]
    x = matrix(task, rows)
    if task.kind == "text":
        vectors = estimator.steps[0][1].transform(x)
        classifier = estimator.steps[-1][1]
        labels = classifier.predict(vectors)
        return [{task.output: str(label) if recognized else None,
                 "has_vocabulary_match": bool(recognized)}
                for label, recognized in zip(labels, vectors.getnnz(axis=1))]
    if task.kind == "anomaly":
        return [{task.output: float(score), "flag_for_review": bool(score > 0)}
                for score in -estimator.decision_function(x)]
    if task.kind == "class":
        index = list(estimator.classes_).index("1")
        values = estimator.predict_proba(x)[:, index]
    else:
        values = estimator.predict(x)
    return [{task.output: float(value)} for value in values]
