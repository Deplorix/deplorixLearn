import type { Lesson } from './types.ts';

export const pythonLessons: Lesson[] = [
  {
    id: 'les_py_01_01',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 1,
    day_number: 1,
    day_schedule: 'Day 01 · Python Foundations',
    title: 'Day 01: Python 3.12 Architecture, Variables, Collections & Control Flow',
    duration: '50 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Start your Python Data Science & Engineering journey from zero: virtual environments, primitive types, lists, tuples, dictionaries, sets, and conditional pipelines.',
    video_url: 'https://www.youtube.com/embed/rfscVS0vtbw',
    practical_prompt: 'Write a Python script that ingests a list of student scores, removes duplicates cleanly using sets, and groups pass/fail summaries into a dictionary.',
    code_starter: `def summarize_cohort_scores(raw_scores: list[int]) -> dict:
    unique_scores = sorted(set(raw_scores))
    passed = [s for s in unique_scores if s >= 70]
    return {
        "total_unique": len(unique_scores),
        "passed_count": len(passed),
        "top_score": max(unique_scores) if unique_scores else 0,
    }

if __name__ == "__main__":
    print(summarize_cohort_scores([65, 78, 92, 78, 84, 59]))
`,
  },
  {
    id: 'les_py_01_02',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 2,
    day_number: 2,
    day_schedule: 'Day 02 · Functional Python & Comprehensions',
    title: 'Day 02: List/Dict Comprehensions, Lambda Pipelines & Generator Expressions',
    duration: '55 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Master lazy evaluation with generators (yield), memory-efficient streaming over large datasets, and expressive comprehension syntax.',
    video_url: 'https://www.youtube.com/embed/bY6m6_IIN94',
    practical_prompt: 'Implement a generator function stream_filtered_logs(records, min_level) that yields error entries without materializing an intermediate list.',
    code_starter: `def stream_filtered_logs(records: list[dict], level: str = "ERROR"):
    for entry in records:
        if entry.get("level") == level:
            yield f"[{entry['timestamp']}] {entry['message']}"

sample = [
    {"timestamp": "10:00", "level": "INFO", "message": "Boot complete"},
    {"timestamp": "10:02", "level": "ERROR", "message": "Database pool timeout"},
]
for line in stream_filtered_logs(sample):
    print(line)
`,
  },
  {
    id: 'les_py_01_03',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 3,
    day_number: 3,
    day_schedule: 'Day 03 · OOP & Dunder Design',
    title: 'Day 03: Python Classes, Dataclasses, Dunder Methods & Context Managers',
    duration: '55 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Design clean domain objects with @dataclass, __repr__, __eq__, custom exceptions, and with-statement resource safety using __enter__/__exit__.',
    video_url: 'https://www.youtube.com/embed/Ej_02ICOIgs',
    practical_prompt: 'Build a DatasetSession context manager class that tracks opened records and guarantees clean closure on exit.',
    code_starter: `from dataclasses import dataclass

@dataclass(frozen=True)
class ModelMetric:
    name: str
    accuracy: float

class DatasetSession:
    def __init__(self, source: str):
        self.source = source
        self.active = False

    def __enter__(self):
        self.active = True
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        self.active = False

with DatasetSession("churn_2026.csv") as session:
    metric = ModelMetric("RandomForest", 0.94)
    print(session.source, session.active, metric)
`,
  },
  {
    id: 'les_py_01_04',
    module_id: 'mod_py_01',
    course_id: 'crs_03',
    order: 4,
    day_number: 4,
    day_schedule: 'Day 04 · File I/O, JSON & Error Handling',
    title: 'Day 04: Pathlib, CSV/JSON Serialization & Resilient Exception Hierarchies',
    duration: '45 mins',
    type: 'PRACTICAL',
    language: 'python',
    content: 'Safely parse CSV and nested JSON feeds with pathlib, structured logging, and typed exception recovery.',
    practical_prompt: 'Write a resilient JSON payload validator that rejects negative amounts and logs structured diagnostics.',
    code_starter: `import json

class PayloadValidationError(ValueError):
    pass

def validate_record(raw_json: str) -> dict:
    data = json.loads(raw_json)
    if float(data.get("amount", -1)) <= 0:
        raise PayloadValidationError("Amount must be positive")
    return data

print(validate_record('{"id": "tx_1", "amount": 4200}'))
`,
  },
  {
    id: 'les_py_02_01',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 1,
    day_number: 5,
    day_schedule: 'Day 05 · NumPy Core',
    title: 'Day 05: NumPy Multidimensional Arrays, Slicing & Vectorized Math',
    duration: '55 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Replace slow Python loops with contiguous C-backed NumPy arrays, vectorized arithmetic, boolean masks, and matrix broadcasting.',
    video_url: 'https://www.youtube.com/embed/QUT1VHiLmmI',
    practical_prompt: 'Compute z-score normalization on a 2D feature matrix purely via NumPy broadcasting with zero explicit loops.',
    code_starter: `def normalize_features(matrix: list[list[float]]) -> list[list[float]]:
    # Vectorized mean & std per column logic
    cols = len(matrix[0])
    means = [sum(row[c] for row in matrix) / len(matrix) for c in range(cols)]
    return [[round(row[c] - means[c], 3) for c in range(cols)] for row in matrix]

print(normalize_features([[10, 200], [20, 400], [30, 600]]))
`,
  },
  {
    id: 'les_py_02_02',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 2,
    day_number: 6,
    day_schedule: 'Day 06 · Pandas DataFrames',
    title: 'Day 06: Pandas DataFrames, Cleaning Missing Values & GroupBy Aggregations',
    duration: '60 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Load real datasets, handle NaN imputation strategies, merge multi-table records, and build summary cohort pivot tables.',
    video_url: 'https://www.youtube.com/embed/vmEHCJofslg',
    practical_prompt: 'Group customer transactions by region, drop corrupted nulls, and calculate rolling 7-day average order value.',
    code_starter: `orders = [
    {"region": "BLR", "amount": 1200},
    {"region": "BLR", "amount": 1800},
    {"region": "MUM", "amount": 1500},
]
summary = {}
for row in orders:
    summary.setdefault(row["region"], []).append(row["amount"])
print({k: sum(v) / len(v) for k, v in summary.items()})
`,
  },
  {
    id: 'les_py_02_03',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 3,
    day_number: 7,
    day_schedule: 'Day 07 · Exploratory Data Analysis',
    title: 'Day 07: Feature Engineering, Outlier Detection & Matplotlib/Seaborn Visuals',
    duration: '50 mins',
    type: 'PRACTICAL',
    language: 'python',
    content: 'Detect skewed distributions via IQR fences, encode categorical columns safely, and visualize correlations cleanly.',
    practical_prompt: 'Implement an IQR outlier filter returning clean bounds (Q1 - 1.5*IQR, Q3 + 1.5*IQR) for revenue telemetry.',
    code_starter: `def iqr_bounds(values: list[float]) -> tuple[float, float]:
    s = sorted(values)
    n = len(s)
    q1 = s[n // 4]
    q3 = s[(3 * n) // 4]
    iqr = q3 - q1
    return (q1 - 1.5 * iqr, q3 + 1.5 * iqr)

print(iqr_bounds([10, 12, 14, 15, 18, 22, 24, 190]))
`,
  },
  {
    id: 'les_py_02_04',
    module_id: 'mod_py_02',
    course_id: 'crs_03',
    order: 4,
    day_number: 8,
    day_schedule: 'Day 08 · SQL & Python Pipelines',
    title: 'Day 08: PostgreSQL Analytics Queries & Automated ETL Ingestion in Python',
    duration: '55 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Connect Python ETL workers to PostgreSQL, execute parameterized window queries, and build idempotent upsert jobs.',
    video_url: 'https://www.youtube.com/embed/qw--VYLpxG4',
    practical_prompt: 'Design an idempotent ETL batch loader that deduplicates incoming event keys before inserting into staging.',
    code_starter: `seen_keys = set()
batch = ["evt_101", "evt_102", "evt_101", "evt_103"]
inserted = [k for k in batch if not (k in seen_keys or seen_keys.add(k))]
print("Idempotent ETL records:", inserted)
`,
  },
  {
    id: 'les_py_03_01',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    order: 1,
    day_number: 9,
    day_schedule: 'Day 09 · Machine Learning Foundations',
    title: 'Day 09: Supervised ML — Linear/Logistic Regression & Train/Test Split Hygiene',
    duration: '60 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Prevent data leakage with strict Scikit-Learn Pipelines, StandardScaler inside folds, and baseline regression/classification benchmarks.',
    video_url: 'https://www.youtube.com/embed/0Lt9w-BxKFQ',
    practical_prompt: 'Compute precision, recall, and F1 score from a binary confusion matrix dictionary without external libraries.',
    code_starter: `def f1_metrics(tp: int, fp: int, fn: int) -> dict:
    precision = tp / (tp + fp) if (tp + fp) else 0.0
    recall = tp / (tp + fn) if (tp + fn) else 0.0
    f1 = (2 * precision * recall) / (precision + recall) if (precision + recall) else 0.0
    return {"precision": round(precision, 3), "recall": round(recall, 3), "f1": round(f1, 3)}

print(f1_metrics(tp=42, fp=6, fn=8))
`,
  },
  {
    id: 'les_py_03_02',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    order: 2,
    day_number: 10,
    day_schedule: 'Day 10 · Ensemble Models & Tuning',
    title: 'Day 10: Decision Trees, Random Forests, Gradient Boosting & Cross-Validation',
    duration: '60 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Tune tree depth, min_samples_leaf, learning rates, and K-Fold ROC-AUC cross-validation on imbalanced churn datasets.',
    video_url: 'https://www.youtube.com/embed/J4Wdy0Wc_xQ',
    practical_prompt: 'Implement k-fold index splitting for n=100 samples and k=5 folds ensuring equal fold coverage.',
    code_starter: `def k_fold_splits(n: int, k: int = 5):
    fold_size = n // k
    for i in range(k):
        val = list(range(i * fold_size, (i + 1) * fold_size))
        train = [x for x in range(n) if x not in val]
        yield train, val

folds = list(k_fold_splits(20, 5))
print("Fold count:", len(folds), "First val indices:", folds[0][1])
`,
  },
  {
    id: 'les_py_03_03',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    order: 3,
    day_number: 11,
    day_schedule: 'Day 11 · FastAPI Production Inference',
    title: 'Day 11: Serving ML Models with Async FastAPI, Pydantic v2 & OpenAPI Docs',
    duration: '65 mins',
    type: 'VIDEO',
    language: 'python',
    content: 'Wrap trained Scikit-Learn artifacts into low-latency FastAPI microservices with typed Pydantic request/response schemas and health checks.',
    video_url: 'https://www.youtube.com/embed/0sOvCWFmrtA',
    practical_prompt: 'Create a Pydantic-style feature schema validator and churn risk scoring handler returning probability + risk tier.',
    code_starter: `def predict_churn_risk(tenure_months: int, support_tickets: int) -> dict:
    score = max(0.05, min(0.95, round(0.65 - (tenure_months * 0.02) + (support_tickets * 0.09), 2)))
    tier = "HIGH" if score >= 0.6 else "MEDIUM" if score >= 0.35 else "LOW"
    return {"churn_probability": score, "risk_tier": tier}

print(predict_churn_risk(tenure_months=4, support_tickets=5))
`,
  },
  {
    id: 'les_py_03_04',
    module_id: 'mod_py_03',
    course_id: 'crs_03',
    order: 4,
    day_number: 12,
    day_schedule: 'Day 12 · Capstone Delivery & Docker',
    title: 'Day 12: Containerizing Python Services with Docker & Automated Pytest Suites',
    duration: '60 mins',
    type: 'ASSIGNMENT',
    language: 'python',
    content: 'Write deterministic pytest unit & API endpoint tests, package your FastAPI inference engine into a slim Python 3.12 Docker image, and prepare defense.',
    practical_prompt: 'Write assertions validating both healthy low-risk predictions and boundary validation errors.',
    code_starter: `def test_prediction_bounds():
    prob = 0.72
    assert 0.0 <= prob <= 1.0
    print("All Python inference assertions passed!")

test_prediction_bounds()
`,
  },
];
