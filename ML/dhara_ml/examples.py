"""Create reproducible artificial case snapshots and short bilingual text fixtures."""
import csv
from datetime import date, timedelta
from pathlib import Path
from random import Random

from .models.catalog import TASKS

GRIEVANCES = {
    "land_survey": ("Survey boundary cuts through the wrong plot", "Khasra map area differs from field measurement",
                    "खसरा नक्शे और जमीन की सीमा में अंतर है"),
    "compensation": ("Award payment has not reached my account", "Structure value missing from payment statement",
                     "मुआवजे की राशि खाते में नहीं आई"),
    "rehabilitation": ("Resettlement housing is still pending", "Family needs relocation allowance",
                       "पुनर्वास आवास का आवंटन लंबित है"),
    "notices": ("Please supply a copy of the published notice", "Hearing date missing from notification",
                "अधिसूचना में सुनवाई की तारीख नहीं दी गई"),
}
DOCUMENTS = {
    "proposal": ("Project proposal and land requirement", "Acquisition request with project justification",
                 "परियोजना प्रस्ताव और भूमि आवश्यकता"),
    "survey_report": ("Field survey and parcel measurements", "Boundary verification and cadastral measurements",
                      "भूखंड सीमा और सर्वेक्षण प्रतिवेदन"),
    "notice": ("Notice of public hearing", "Publication of preliminary acquisition notification",
               "जन सुनवाई की सार्वजनिक सूचना"),
    "award": ("Award statement and valuation schedule", "Compensation award and amounts payable",
              "प्रतिकर अवार्ड और देय राशि विवरण"),
    "rr_plan": ("Rehabilitation scheme and relocation schedule", "Resettlement plan and family entitlements",
                "पुनर्वास योजना और परिवारों की पात्रता"),
}


def example_rows(name, count=240):
    task = TASKS[name]
    rng = Random(410 + list(TASKS).index(name))
    for i in range(count):
        day = date(2023, 1, 1) + timedelta(days=i * 3)
        row = {"project_id": f"P{i:04d}", "as_of": day.isoformat()}
        known_after = 1
        if task.kind == "text":
            phrases = GRIEVANCES if name == "grievance_route" else DOCUMENTS
            label = task.labels[i % len(task.labels)]
            row.update(text=rng.choice(phrases[label]))
            row[task.target] = label
        elif name in ("stage_eta", "stage_delay"):
            budget = rng.choice([20, 35, 60])
            age = rng.randint(1, budget - 1 if name == "stage_delay" else budget + 10)
            docs, objections, parcels, queue = (rng.randrange(n) for n in (7, 5, 100, 40))
            row.update(stage=rng.choice(["survey", "hearing", "award", "possession"]),
                       project_type=rng.choice(["rail", "highway", "irrigation"]),
                       stage_age_days=age, stage_budget_days=budget, pending_documents=docs,
                       open_objections=objections, parcels=parcels + 1, office_queue=queue)
            remaining = max(1, round(4 + docs * 2 + objections * 2 + queue / 5 + rng.gauss(0, 4)))
            row[task.target] = remaining if name == "stage_eta" else int(age + remaining > budget)
            known_after = remaining
        elif name == "payment_progress":
            balance = rng.randint(5, 500)
            prior = rng.randint(0, 140)
            row.update(outstanding_lakh=balance, paid_last_30d_lakh=prior,
                       pending_claims=rng.randint(1, 90), oldest_pending_days=rng.randint(1, 120),
                       project_type=rng.choice(["highway", "rail", "irrigation"]))
            row[task.target] = round(min(1, max(0, (prior + rng.gauss(5, 12)) / balance)), 5)
            known_after = 30
        elif name == "rr_progress":
            pending, staff, prior = rng.randint(1, 200), rng.randint(1, 12), rng.randint(0, 45)
            row.update(families_pending=pending, families_served_last_30d=prior, staff_count=staff,
                       oldest_pending_days=rng.randint(1, 100), project_type=rng.choice(["irrigation", "rail"]))
            row[task.target] = round(min(1, max(0, round(prior * 0.7 + staff + rng.gauss(0, 5)) / pending)), 5)
            known_after = 30
        else:
            row.update(days_since_update=rng.randint(1, 42), pending_documents=rng.randint(0, 7),
                       open_objections=rng.randrange(5), outstanding_lakh=rng.randint(5, 140),
                       families_pending=rng.randint(0, 60))
        if task.target:
            row["outcome_known_on"] = (day + timedelta(days=known_after)).isoformat()
        yield {key: str(value) for key, value in row.items()}


def write_examples(directory):
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    paths = [directory / (name + suffix) for name in TASKS for suffix in (".csv", "_input.csv")]
    if any(path.exists() for path in paths):
        raise ValueError("Choose a directory without existing example CSVs")
    for name, task in TASKS.items():
        rows = list(example_rows(name))
        # Keep the final observation out of both the training and evaluation CSV.
        sample = {k: v for k, v in rows.pop().items() if k not in (task.target, "outcome_known_on")}
        for suffix, records in [(".csv", rows), ("_input.csv", [sample])]:
            with (directory / (name + suffix)).open("w", newline="", encoding="utf-8") as stream:
                writer = csv.DictWriter(stream, fieldnames=list(records[0]))
                writer.writeheader()
                writer.writerows(records)
