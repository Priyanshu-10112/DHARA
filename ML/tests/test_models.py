import tempfile
import unittest
from pathlib import Path

from dhara_ml.data import features, load_csv, targets, temporal_split
from dhara_ml.examples import example_rows, write_examples
from dhara_ml.models.catalog import TASKS
from dhara_ml.training import load_model, predict, save, train


class ModelTests(unittest.TestCase):
    def test_all_models_round_trip(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            write_examples(root)
            for name, task in TASKS.items():
                with self.subTest(name=name):
                    rows = load_csv(root / f"{name}.csv")
                    inputs = load_csv(root / f"{name}_input.csv")
                    model = train(name, rows)
                    self.assertGreater(model["report"]["holdout_rows"], 0)
                    path = root / f"{name}.joblib"
                    save(model, path)
                    score = predict(load_model(path), inputs)
                    self.assertEqual(score, predict(model, inputs))
                    value = score[0][task.output]
                    if task.kind in ("share", "class"):
                        self.assertTrue(0 <= value <= 1)
                    elif task.kind == "text":
                        self.assertIn(value, task.labels)
                        self.assertIsNone(predict(model, [{"text": "★★★"}])[0][task.output])
                    elif task.kind == "regression":
                        self.assertGreaterEqual(value, 0)
                    else:
                        self.assertEqual(score[0]["flag_for_review"], value > 0)

    def test_cutoff_excludes_overlapping_projects_and_future_labels(self):
        rows = list(example_rows("stage_eta", 60))
        rows[0]["project_id"] = rows[-1]["project_id"]
        rows[1]["outcome_known_on"] = rows[-1]["as_of"]
        training, held_out, cutoff = temporal_split(rows, TASKS["stage_eta"])
        self.assertNotIn(rows[0], training)
        self.assertNotIn(rows[1], training)
        self.assertTrue({r["project_id"] for r in training}.isdisjoint(r["project_id"] for r in held_out))
        self.assertTrue(all(r["outcome_known_on"] < cutoff for r in training))

    def test_bad_inputs(self):
        stage = next(example_rows("stage_delay"))
        for change in ({"stage_age_days": stage["stage_budget_days"]}, {"office_queue": "nan"},
                       {"open_objections": "-1"}, {"stage": ""}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                features(TASKS["stage_delay"], [dict(stage, **change)])
        pay = next(example_rows("payment_progress"))
        with self.assertRaises(ValueError):
            features(TASKS["payment_progress"], [dict(pay, outstanding_lakh="0")])
        with self.assertRaises(ValueError):
            targets(TASKS["payment_progress"], [dict(pay, paid_share_next_30d="1.2")])
        with self.assertRaisesRegex(ValueError, "full observation window"):
            rows = list(example_rows("rr_progress", 100))
            rows[0]["outcome_known_on"] = rows[0]["as_of"]
            temporal_split(rows, TASKS["rr_progress"])


if __name__ == "__main__":
    unittest.main()
