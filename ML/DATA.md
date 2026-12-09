# CSV specification

Use one row per observation and UTF-8 headers matching the names below. Dates use YYYY-MM-DD. Numeric values are finite and non-negative. A zero is an observed zero. Supply recorded values for every required input.

## Training metadata

| Field | Meaning |
|---|---|
| `project_id` | Stable project identifier used to keep projects separate during evaluation |
| `as_of` | Date at which the inputs were observable |
| `outcome_known_on` | First date on which the final target could be observed. Required for every supervised task |

For prediction, supply the input columns only. An optional `project_id` is echoed with the one-based row number. Project IDs and dates are excluded from the estimator inputs.

## Stage delay and remaining time

Both tasks use `stage`, `project_type`, `stage_age_days`, `stage_budget_days`, `pending_documents`, `open_objections`, `parcels` and `office_queue`. Age is the elapsed calendar time since stage entry. Budget is the positive number of calendar days between stage entry and the applicable deadline known at the snapshot. Queue is the number of cases awaiting action at that office. Use consistent stage and project-type spellings.

- For `stage_delay`, supply `missed_stage_deadline` as 1 if the stage completed after that deadline or was still open after it, and 0 if it completed on time. Score open snapshots strictly before the deadline.
- For `stage_eta`, supply `remaining_days` from snapshot to recorded stage completion. Pending stages without an observed completion have no regression target. A model trained only on completed stages can underestimate long-running work.

## Compensation disbursement

Use `project_type`, `outstanding_lakh`, `paid_last_30d_lakh`, `pending_claims` and `oldest_pending_days`. Express rupee amounts in lakhs throughout. The target `paid_share_next_30d` is the amount of the snapshot balance settled in the following 30 days divided by that balance. Exclude new liabilities from the numerator. Include only positive outstanding balances.

## Rehabilitation and resettlement

Use `project_type`, `families_pending`, `families_served_last_30d`, `staff_count` and `oldest_pending_days`. Set a consistent recorded milestone for “served” across a cohort, such as completion of all assigned assistance. The target `served_share_next_30d` is the share of the snapshot's pending families reaching that milestone over the next 30 days. Include only nonempty pending cohorts. Both 30-day tasks require a fully observed outcome window.

## Grievances and documents

| Task | Input | Reviewer-assigned target and allowed values |
|---|---|---|
| `grievance_route` | `text` containing the subject and grievance description available on receipt | `office_topic` with `land_survey`, `compensation`, `rehabilitation` or `notices` |
| `document_type` | `text` from a document title or extracted body | `document_type` with `proposal`, `survey_report`, `notice`, `award` or `rr_plan` |

Supply de-identified input text in the languages used by the receiving offices. Exclude later replies, review decisions and routing fields from the text. Use CSV quoting for commas and multiline text.

## Record review

Use `days_since_update`, `pending_documents`, `open_objections`, `outstanding_lakh` and `families_pending`. Fit a reference cohort of comparable projects or offices. Unusually large projects can be flagged even when their records are correct. Review scores are relative to the fitted cohort. This task uses neither a target nor an outcome date.
