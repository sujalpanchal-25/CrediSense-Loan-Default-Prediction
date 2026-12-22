from fastapi import FastAPI
import joblib
import pandas as pd
from pydantic import BaseModel,Field
from typing import Literal
from contextlib import asynccontextmanager
from fastapi.staticfiles import StaticFiles

ml_model = {}
@asynccontextmanager
async def lifespan(app : FastAPI):
    ml_model['model'] = joblib.load("credit_risk_model.pkl")
    ml_model['threshold'] = joblib.load("best_threshold.pkl")
    
    yield
    ml_model.clear()

app = FastAPI(lifespan=lifespan)

class LoanApplication(BaseModel):
    person_age                      : int    = Field(...,ge=18)
    person_income                   : float  = Field(...,ge=1000)
    person_home_ownership           : Literal['RENT', 'OWN', 'MORTGAGE', 'OTHER']
    person_emp_length               : float  = Field(...,ge=0,le=123)
    loan_intent                     : Literal['PERSONAL', 'EDUCATION', 'MEDICAL', 'VENTURE', 'HOMEIMPROVEMENT','DEBTCONSOLIDATION']
    loan_grade                      : Literal['D', 'B', 'C', 'A', 'E', 'F', 'G']
    loan_amnt                       : int    = Field(...,ge=500)
    loan_int_rate                   : float  = Field(...,ge=5.42)
    loan_percent_income             : float  = Field(...,ge=0)
    cb_person_default_on_file       : Literal['Y', 'N']
    cb_person_cred_hist_length      :  int   = Field(...,ge=2,le=30)               
 
 
@app.post('/predict')
def predict(data:LoanApplication):
    input_df = pd.DataFrame([data.dict()])
    
    probability = ml_model['model'].predict_proba(input_df)[:,1][0]
    
    prediction = int(probability >= ml_model['threshold'])
    
    return {
        "default_probability" : probability,
        "default_prediction" : prediction,
        "threshold" : ml_model['threshold'],
        "Result" : "High Risk" if prediction == 1 else "Low Risk"
    }


app.mount("/",StaticFiles(directory="static",html=True),name="static")