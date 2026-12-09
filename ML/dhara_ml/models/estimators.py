from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder


def build_estimator(task):
    if task.kind == "text":
        return make_pipeline(
            TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), sublinear_tf=True),
            LogisticRegression(class_weight="balanced", max_iter=600, random_state=42),
        )
    if task.kind == "anomaly":
        # Flag records beyond the training cohort's 95th anomaly percentile.
        return IsolationForest(n_estimators=120, contamination=0.05, random_state=42)

    numeric = list(range(len(task.numeric)))
    categorical = list(range(len(numeric), len(numeric) + len(task.categories)))
    columns = ColumnTransformer([
        ("numbers", "passthrough", numeric),
        ("categories", OneHotEncoder(handle_unknown="ignore"), categorical),
    ])
    settings = dict(n_estimators=100, min_samples_leaf=2, random_state=42, n_jobs=1)
    forest = RandomForestClassifier(**settings) if task.kind == "class" else RandomForestRegressor(**settings)
    return make_pipeline(columns, forest)
