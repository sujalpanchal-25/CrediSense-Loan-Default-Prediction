<div align="center">

<img src="assets/hero-banner.svg" alt="CrediSense — Loan Default Prediction System" width="100%" />

<br /><br />

# CrediSense — Loan Default Prediction System

**Smart, calibrated credit-risk assessment with a responsive FinTech web studio**

[![Python](https://img.shields.io/badge/Python-3.13-0f172a?style=for-the-badge&logo=python&logoColor=34d399)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.168-0f172a?style=for-the-badge&logo=fastapi&logoColor=2dd4bf)](https://fastapi.tiangolo.com/)
[![XGBoost](https://img.shields.io/badge/XGBoost-3.5.0-0f172a?style=for-the-badge&logo=xgboost&logoColor=34d399)](https://xgboost.readthedocs.io/)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-1.6.1-0f172a?style=for-the-badge&logo=scikitlearn&logoColor=f59e0b)](https://scikit-learn.org/)
[![Responsive UI](https://img.shields.io/badge/UI-Desktop%20%26%20Mobile-0f172a?style=for-the-badge&logo=googlechrome&logoColor=38bdf8)](#screenshots)

[Overview](#what-this-project-does--predicts) • [Screenshots](#screenshots) • [Architecture](#system-architecture) • [ML Pipeline](#machine-learning-pipeline--benchmarks) • [Quick Start](#quick-start) • [API Reference](#api-reference)

</div>

---

## What This Project Does & Predicts

**CrediSense** is an end-to-end **Loan Default Risk Prediction System** that evaluates whether a loan applicant is likely to repay or default on a loan—in milliseconds. It combines a calibrated **XGBoost** machine learning pipeline with a **FastAPI** backend and a responsive dark-themed web interface designed for both **desktop** and **mobile** devices.

### What It Predicts

When you enter a borrower's financial profile and loan terms (11 inputs total), CrediSense predicts:

1. **Default Probability (`0%` – `100%`)**
   A calibrated percentage estimating the real-world likelihood that the borrower will fail to repay the loan.
2. **Binary Risk Decision (`0` or `1`)**
   Compares the predicted probability against the model's optimized decision threshold (**`44.3%` / `0.4433`**) to flag high-risk applications.
3. **Clear 3-Tier Risk Rating**
   Translates the score into an easy-to-read underwriting category:
   - **Low Risk** (`< 20.0%` probability) — Strong repayment profile
   - **Moderate Risk** (`20.0% – 44.2%` probability) — Elevated caution recommended
   - **High Risk** (`≥ 44.3%` probability / `default_prediction = 1`) — Exceeds default risk threshold

### How It Works in 3 Simple Steps

> [!TIP]
> **No manual setup needed to test scenarios:** Click **Prime Applicant**, **Moderate Profile**, or **High-Risk Profile** at the top of the UI to auto-fill realistic borrower data and test predictions immediately.

1. **Enter Applicant & Loan Details** — Fill in age, annual income, home ownership, employment length, credit history, loan amount, interest rate, loan purpose, and loan grade. The **Loan-to-Income Ratio** auto-calculates as you type.
2. **Real-Time ML Scoring** — The frontend sends a validated JSON payload to `POST /predict`. FastAPI runs it through the `ColumnTransformer` preprocessor and **5-fold Isotonic-Calibrated XGBoost** classifier.
3. **Visual Risk Readout & Comparison** — The UI animates a semi-circular probability gauge, highlights key affordability metrics, and saves recent runs in session history so you can reload and compare profiles with one tap.

---

## Screenshots

### Desktop Underwriting Studio (`1440 × 900`)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/desktop-low-risk.png" alt="CrediSense Desktop Low Risk View" width="100%" />
      <br />
      <sub><b>Prime Applicant</b> — <code>0.6%</code> Default Probability (<b>Low Risk</b>)</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/desktop-high-risk.png" alt="CrediSense Desktop High Risk View" width="100%" />
      <br />
      <sub><b>High-Risk Profile</b> — <code>91.9%</code> Default Probability (<b>High Risk</b>) + Session History</sub>
    </td>
  </tr>
</table>

### Mobile Responsive Experience (`390 × 844`)

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/mobile-form.png" alt="CrediSense Mobile Form View" width="290" />
      <br />
      <sub><b>Mobile Form &amp; Presets</b> — Single-column layout, 48px touch inputs &amp; tooltips</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/mobile-results.png" alt="CrediSense Mobile Results View" width="290" />
      <br />
      <sub><b>Mobile Gauge &amp; History</b> — <code>35.9%</code> Moderate Risk gauge &amp; stacked comparison cards</sub>
    </td>
  </tr>
</table>

---

## System Architecture

<div align="center">
  <img src="assets/architecture.svg" alt="CrediSense System Architecture Diagram" width="100%" />
</div>

### End-to-End Request & Training Flow

```mermaid
flowchart LR
    subgraph Client["Frontend Studio (static/)"]
        UI["HTML5 + CSS3 Responsive UI"]
        JS["Vanilla JS Controller (app.js)"]
        UI -->|"Input Validation & Auto LTI"| JS
    end

    subgraph Server["FastAPI Backend (main.py)"]
        API["POST /predict (Pydantic LoanApplication)"]
        Static["StaticFiles Mount (/)"]
    end

    subgraph Inference["Calibrated ML Engine (.pkl)"]
        Prep["ColumnTransformer (Median Imputer + OneHotEncoder)"]
        XGB["XGBClassifier (243 trees, max_depth=5)"]
        Cal["CalibratedClassifierCV (cv=5, isotonic)"]
        Thresh["Decision Threshold (0.4433)"]
        Prep --> XGB --> Cal --> Thresh
    end

    subgraph Training["Offline Training (Credit_Risk.ipynb)"]
        Data["credit_risk_dataset.csv (32,581 rows)"]
        CV["5-Fold Stratified CV & RandomizedSearchCV"]
        SHAP["SHAP Global & Local Explainability"]
        Data --> CV --> SHAP
    end

    JS -->|"JSON Request"| API
    API -->|"pd.DataFrame"| Prep
    Thresh -->|"Probability + Risk Result"| JS
    SHAP -.->|"joblib.dump"| Inference
```

### Architecture Layers

| Layer | Files | Responsibility |
| :--- | :--- | :--- |
| **Frontend Studio** | `static/index.html`<br>`static/styles.css`<br>`static/app.js` | Responsive mobile-first & desktop layout, 3 sample applicant presets, live Loan-to-Income auto-sync, accessible click/hover tooltips, animated SVG semi-circular risk gauge, and `sessionStorage` assessment history. |
| **API & Validation** | `main.py` | FastAPI lifespan preloads ML artifacts into memory at startup; validates all 11 fields using Pydantic `LoanApplication` constraints; exposes `POST /predict` and serves static frontend files at `/`. |
| **ML Inference Engine** | `credit_risk_model.pkl`<br>`best_threshold.pkl` | Scikit-learn `CalibratedClassifierCV` (`isotonic`, 5-fold) wrapping a `ColumnTransformer` + tuned `XGBClassifier`, paired with the F1-optimized cutoff (`0.443259`). |
| **Training & Explainability** | `Credit_Risk.ipynb`<br>`credit_risk_dataset.csv` | Exploratory analysis, deduplication & outlier filtering, 5-fold Stratified CV, 150-iteration `RandomizedSearchCV`, calibration curve verification, and global/local SHAP interpretability. |

### Project Structure

```text
17 ML/
├── main.py                     # FastAPI application, Pydantic schema, /predict & static mount
├── credit_risk_model.pkl       # Serialized CalibratedClassifierCV (Pipeline + XGBClassifier)
├── best_threshold.pkl          # Serialized optimal classification threshold (0.443259)
├── credit_risk_dataset.csv     # Raw historical loan dataset (32,581 rows, 12 columns)
├── Credit_Risk.ipynb           # Full EDA, CV, tuning, calibration, and SHAP notebook
├── Credit_Risk_prac.ipynb      # Practice / experimentation notebook
├── static/
│   ├── index.html              # Semantic, accessible UI structure & form cards
│   ├── styles.css              # FinTech dark theme + responsive tablet/mobile breakpoints
│   └── app.js                  # Form validation, /predict integration, gauge & history logic
├── assets/                     # Hero banner, architecture diagram, desktop & mobile screenshots
└── README.md                   # Project documentation
```

---

## Machine Learning Pipeline & Benchmarks

### Dataset & Feature Engineering

- **Source Dataset**: `credit_risk_dataset.csv` containing **`32,581`** loan records (`25,473` repaid `0` / `7,108` defaulted `1`).
- **Data Cleaning**: Deduplicated to `32,416` rows and filtered impossible age (`> 100` or `< 18`), invalid employment length (`> person_age` or `> 60`), and non-positive loan amounts.
- **Preprocessing (`ColumnTransformer`)**:
  - **7 Numerical Features** (`person_age`, `person_income`, `person_emp_length`, `loan_amnt`, `loan_int_rate`, `loan_percent_income`, `cb_person_cred_hist_length`): `SimpleImputer(strategy="median")`
  - **4 Categorical Features** (`person_home_ownership`, `loan_intent`, `loan_grade`, `cb_person_default_on_file`): `SimpleImputer(strategy="constant", fill_value="Missing")` + `OneHotEncoder(handle_unknown="ignore")`

### Model Comparison (`Credit_Risk.ipynb`)

| Evaluation Stage | Model | ROC-AUC | Accuracy | Precision (Default) | Recall (Default) | F1-Score |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **5-Fold Stratified CV** | Logistic Regression (Baseline) | `0.871` | `0.812` | `0.545` | `0.778` | `0.641` |
| **5-Fold Stratified CV** | XGBoost | **`0.939`** | **`0.909`** | **`0.791`** | **`0.786`** | **`0.788`** |
| **Holdout Test Set (`n = 6,305`)** | Baseline Logistic Regression | — | `0.82` | `0.56` | `0.79` | `0.65` |
| **Holdout Test Set (`n = 6,305`)** | Tuned XGBoost (`150` iter search) | — | **`0.92`** | **`0.81`** | **`0.81`** | **`0.81`** |

> [!NOTE]
> The deployed model (`credit_risk_model.pkl`) wraps the tuned `XGBClassifier` (`243` estimators, `max_depth=5`, `learning_rate≈0.158`, `scale_pos_weight≈3.631`) inside a 5-fold `CalibratedClassifierCV(method="isotonic")` so predicted probabilities align closely with empirical default frequencies.

### Sample Profile Predictions (Live API Verification)

| Sample Profile | Key Inputs | Predicted Probability | Risk Rating |
| :--- | :--- | :---: | :--- |
| **Prime Applicant** | Age `32`, `$85,000` income, Mortgage, Grade `A`, `7.49%` APR, `$10,000` loan | **`0.6%`** | **Low Risk** |
| **Moderate Profile** | Age `27`, `$50,000` income, Rent, Grade `D`, `12.50%` APR, `$11,000` Medical | **`35.9%`** | **Moderate Risk** |
| **High-Risk Profile** | Age `24`, `$40,000` income, Rent, Grade `D`, `15.00%` APR, `$9,600` Venture | **`91.9%`** | **High Risk** |

---

## Quick Start

### 1. Prerequisites

Ensure Python (`3.10+` recommended; verified on **Python 3.13**) and the project dependencies are available:

```bash
pip install fastapi uvicorn pandas scikit-learn xgboost joblib pydantic
```

*(If this repository's virtual environment `.venv` is already configured, you can run directly with it without reinstalling.)*

### 2. Start the FastAPI Server

```powershell
# Windows (using existing .venv)
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

```bash
# macOS / Linux
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Open the App

Visit **[http://127.0.0.1:8000](http://127.0.0.1:8000)** in your desktop or mobile browser. Interactive Swagger API docs are also available at **[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)**.

---

## API Reference

### `POST /predict`

Evaluates a borrower's loan application and returns calibrated default probability and risk classification.

| Field | Type | Validation / Allowed Values |
| :--- | :--- | :--- |
| `person_age` | `int` | `>= 18` |
| `person_income` | `float` | `>= 1000` |
| `person_home_ownership` | `Literal` | `'RENT' \| 'OWN' \| 'MORTGAGE' \| 'OTHER'` |
| `person_emp_length` | `float` | `0` to `123` |
| `loan_intent` | `Literal` | `'PERSONAL' \| 'EDUCATION' \| 'MEDICAL' \| 'VENTURE' \| 'HOMEIMPROVEMENT' \| 'DEBTCONSOLIDATION'` |
| `loan_grade` | `Literal` | `'A' \| 'B' \| 'C' \| 'D' \| 'E' \| 'F' \| 'G'` |
| `loan_amnt` | `int` | `>= 500` |
| `loan_int_rate` | `float` | `>= 5.42` |
| `loan_percent_income` | `float` | `>= 0` |
| `cb_person_default_on_file` | `Literal` | `'Y' \| 'N'` |
| `cb_person_cred_hist_length` | `int` | `2` to `30` |

<details>
<summary><b>Example JSON Request &amp; Response</b></summary>

**Request (`POST /predict`)**

```json
{
  "person_age": 27,
  "person_income": 50000,
  "person_home_ownership": "RENT",
  "person_emp_length": 3,
  "loan_intent": "MEDICAL",
  "loan_grade": "D",
  "loan_amnt": 11000,
  "loan_int_rate": 12.5,
  "loan_percent_income": 0.22,
  "cb_person_default_on_file": "N",
  "cb_person_cred_hist_length": 4
}
```

**Response (`200 OK`)**

```json
{
  "default_probability": 0.3589810222387314,
  "default_prediction": 0,
  "threshold": 0.44325893223285673,
  "Result": "Low Risk"
}
```

*(Note: The frontend UI further classifies scores between ~`20%` and `44.3%` as **Moderate Risk** for clearer underwriting guidance.)*

</details>

---

<div align="center">
<sub>Built with FastAPI, XGBoost, scikit-learn, and Vanilla JS • Risk estimates are informational only and do not guarantee loan approval or rejection.</sub>
</div>
