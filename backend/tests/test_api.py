import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app

APPLICANT = {
    "person_age": 26, "person_income": 62000, "person_emp_length": 4, "loan_amnt": 20000,
    "loan_int_rate": 10.38, "cb_person_cred_hist_length": 4, "person_home_ownership": "MORTGAGE",
    "loan_intent": "MEDICAL", "loan_grade": "B", "cb_person_default_on_file": "N",
}
needs_model = pytest.mark.skipif(not get_settings().model_path.exists(), reason="saved model not present")


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client):
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert set(body["results_available"]) <= {"overview", "analysis", "models", "interpretation", "evaluation", "schema"}


@pytest.mark.parametrize("name", ["overview", "analysis", "models", "interpretation", "evaluation", "schema"])
def test_results_bundles(client, name):
    response = client.get(f"/api/results/{name}")
    assert response.status_code == 200
    assert isinstance(response.json(), dict)


def test_unknown_bundle_is_rejected(client):
    assert client.get("/api/results/secrets").status_code == 422


@needs_model
def test_predict_matches_notebook_borderline_example(client):
    # The notebook's borderline training applicant (phase 8.5) has P(default) ≈ 0.17 at threshold 0.17
    body = client.post("/api/predict", json=APPLICANT).json()
    assert body["probability"] == pytest.approx(0.17, abs=0.01)
    assert body["threshold"] == pytest.approx(0.17)
    assert len(body["contributions"]) == 13
    # SHAP values add up to the model's log-odds
    assert body["base_value"] + sum(c["shap"] for c in body["contributions"]) == pytest.approx(body["log_odds"], abs=1e-3)


@needs_model
def test_missing_optional_inputs_are_allowed(client):
    body = client.post("/api/predict", json={**APPLICANT, "person_emp_length": None, "loan_int_rate": None}).json()
    assert 0 <= body["probability"] <= 1


@pytest.mark.parametrize("override", [{"person_age": 15}, {"person_emp_length": 30}, {"loan_grade": "Z"},
                                      {"person_income": 0}])
def test_invalid_applications_are_rejected(client, override):
    assert client.post("/api/predict", json={**APPLICANT, **override}).status_code == 422


@needs_model
def test_sensitivity_crosses_the_loan_to_income_cliff(client):
    body = client.post("/api/predict/sensitivity", json={"applicant": APPLICANT, "feature": "loan_amnt"}).json()
    probs = {round(p["value"]): p["probability"] for p in body["points"]}
    assert body["current_value"] == 20000
    assert len(body["points"]) >= 20
    # Phase 8.5 what-if: well below 0.30 loan-to-income the risk is far lower than at the current amount
    assert min(p for v, p in probs.items() if v < 18000) < probs[20000]


@needs_model
def test_typical_applicant_is_within_training_range(client):
    assert client.post("/api/predict", json=APPLICANT).json()["out_of_range"] == []


@needs_model
def test_inputs_outside_training_range_are_flagged(client):
    # A $110,000 loan on $21,700 income: both the amount and the ratio exceed anything seen in training
    applicant = APPLICANT | {"person_age": 23, "person_income": 21700, "loan_amnt": 110000,
                             "person_emp_length": 2, "cb_person_cred_hist_length": 2}
    flagged = {w["feature"]: w for w in client.post("/api/predict", json=applicant).json()["out_of_range"]}
    assert set(flagged) == {"loan_amnt", "loan_to_income"}
    assert flagged["loan_amnt"]["value"] == 110000 and flagged["loan_amnt"]["max"] < 110000
    assert flagged["loan_to_income"]["value"] > flagged["loan_to_income"]["max"]


@needs_model
def test_rate_unusual_for_grade_is_flagged(client):
    # 12% is a normal rate overall, but no grade A loan in training had a rate above 9.63%
    body = client.post("/api/predict", json=APPLICANT | {"loan_grade": "A", "loan_int_rate": 12}).json()
    flagged = {w["feature"]: w for w in body["out_of_range"]}
    assert set(flagged) == {"loan_int_rate_for_grade"}
    assert flagged["loan_int_rate_for_grade"]["max"] < 12
