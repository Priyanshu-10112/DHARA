from dataclasses import dataclass


@dataclass(frozen=True)
class Task:
    kind: str
    numeric: tuple[str, ...] = ()
    categories: tuple[str, ...] = ()
    target: str = ""
    labels: tuple[str, ...] = ()
    output: str = ""


STAGE_NUMBERS = ("stage_age_days", "stage_budget_days", "pending_documents",
                 "open_objections", "parcels", "office_queue")
STAGE_CATEGORIES = ("stage", "project_type")
PAYMENT_NUMBERS = ("outstanding_lakh", "paid_last_30d_lakh", "pending_claims",
                   "oldest_pending_days")
RR_NUMBERS = ("families_pending", "families_served_last_30d", "staff_count",
              "oldest_pending_days")
AUDIT_NUMBERS = ("days_since_update", "pending_documents", "open_objections",
                 "outstanding_lakh", "families_pending")
ROUTES = ("land_survey", "compensation", "rehabilitation", "notices")
DOC_TYPES = ("proposal", "survey_report", "notice", "award", "rr_plan")

TASKS = {
    "stage_delay": Task("class", STAGE_NUMBERS, STAGE_CATEGORIES, "missed_stage_deadline",
                        ("0", "1"), "delay_probability"),
    "stage_eta": Task("regression", STAGE_NUMBERS, STAGE_CATEGORIES,
                      "remaining_days", output="estimated_remaining_days"),
    "payment_progress": Task("share", PAYMENT_NUMBERS, ("project_type",),
                             "paid_share_next_30d", output="estimated_paid_share_next_30d"),
    "rr_progress": Task("share", RR_NUMBERS, ("project_type",),
                        "served_share_next_30d", output="estimated_served_share_next_30d"),
    "grievance_route": Task("text", target="office_topic", labels=ROUTES, output="suggested_topic"),
    "document_type": Task("text", target="document_type", labels=DOC_TYPES, output="suggested_type"),
    "record_anomaly": Task("anomaly", AUDIT_NUMBERS, output="review_score"),
}
