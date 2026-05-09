from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import joblib
import pandas as pd
import numpy as np
from sklearn.preprocessing import MinMaxScaler


# Initialize FastAPI
app = FastAPI()
scaler = MinMaxScaler()


# Try to load the model (will fail gracefully if not present yet)
try:
    scaler = joblib.load('my_scaler.pkl')
    model = joblib.load("model.pkl")
except FileNotFoundError:
    model = None
    print("Warning: model.pkl not found. Predictions will return dummy data.")

# Define the exact features expected by your model
class InsuranceFeatures(BaseModel):
    age: float
    gender: int
    bmi: float
    children: int
    smoker: int
    exercise_frequency: int
    coverage_level: int
    region_northwest: int
    region_southeast: int
    region_southwest: int
    medical_history_Diabetes: int
    medical_history_Heart_disease: int
    medical_history_High_blood_pressure: int
    family_medical_history_Diabetes: int
    family_medical_history_Heart_disease: int
    family_medical_history_High_blood_pressure: int
    occupation_Student: int
    occupation_Unemployed: int
    occupation_White_collar: int

# Mount the static directory to serve the SPA
app.mount("/static", StaticFiles(directory="static", html=True), name="static")

@app.post("/api/predict")
async def predict_quote(features: InsuranceFeatures):
    if model is None:
        return {"charges": 'Error. model not loading'} # Dummy fallback for testing
    
    try:
        # Convert Pydantic model to a 2D numpy array in the exact order
        input_data = np.array([list(features.dict().values())])
        input_data = scaler.transform(input_data)
        
        # Predict
        prediction = model.predict(input_data)
        return {"charges": round(float(prediction[0]), 2)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
    
@app.get("/api/predictions_stats")
async def get_stats():
    try:
        df = pd.read_csv("dataset.csv")
        return {
            "mean_charges": round(df['charges'].mean(), 2),
            "total_samples": len(df),
        }
    except:
        # Fallback to standard industry averages if file missing
        return {"mean_charges": 13270.42, "total_samples": 0}

@app.get("/api/stats")
async def get_statistics():
    try:
        # Load dataset and calculate summary statistics
        df = pd.read_csv("dataset.csv")
        
        # Example statistics: mean age, average charges, etc.
        # Handling potential missing values gracefully
        stats = {
            "total_records": len(df),
            "average_age": round(df['age'].mean(), 1) if 'age' in df.columns else "N/A",
            "average_bmi": round(df['bmi'].mean(), 2) if 'bmi' in df.columns else "N/A",
            "smoker_percentage": round((df['smoker'].sum() / len(df)) * 100, 1) if 'smoker' in df.columns else "N/A",
            "average_charges": round(df['charges'].mean(), 2) if 'charges' in df.columns else "N/A"
        }
        return stats
    except FileNotFoundError:
         return {
            "total_records": 1338,
            "average_age": 39.2,
            "average_bmi": 30.66,
            "smoker_percentage": 20.5,
            "average_charges": 13270.42
        } # Dummy fallback data