// --- SPA Routing ---
const navPredict = document.getElementById('nav-predict');
const navStats = document.getElementById('nav-stats');
const viewPredict = document.getElementById('view-predict');
const viewStats = document.getElementById('view-stats');

navPredict.addEventListener('click', (e) => {
    e.preventDefault();
    viewPredict.classList.add('active');
    viewPredict.classList.remove('hidden');
    viewStats.classList.add('hidden');
    viewStats.classList.remove('active');
    navPredict.classList.add('active');
    navStats.classList.remove('active');
});

navStats.addEventListener('click', (e) => {
    e.preventDefault();
    viewStats.classList.add('active');
    viewStats.classList.remove('hidden');
    viewPredict.classList.add('hidden');
    viewPredict.classList.remove('active');
    navStats.classList.add('active');
    navPredict.classList.remove('active');
    
    // Fetch stats when view is opened
    fetchStatistics();
});

// --- View 1: Form Submission & Prediction ---
let comparisonChart = null;
let riskRadarChart = null;

document.getElementById('prediction-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const region = document.getElementById('region').value;
    const occupation = document.getElementById('occupation').value;

    // Map form inputs to the exact feature array shape required by FastAPI
    const payload = {
        age: parseFloat(document.getElementById('age').value),
        gender: parseInt(document.getElementById('gender').value),
        bmi: parseFloat(document.getElementById('bmi').value),
        children: parseInt(document.getElementById('children').value),
        smoker: parseInt(document.getElementById('smoker').value),
        exercise_frequency: parseInt(document.getElementById('exercise_frequency').value),
        coverage_level: parseInt(document.getElementById('coverage_level').value),
        
        // One-hot encoding regions
        region_northwest: region === 'northwest' ? 1 : 0,
        region_southeast: region === 'southeast' ? 1 : 0,
        region_southwest: region === 'southwest' ? 1 : 0,
        
        // Medical history
        medical_history_Diabetes: document.getElementById('mh_diabetes').checked ? 1 : 0,
        medical_history_Heart_disease: document.getElementById('mh_heart').checked ? 1 : 0,
        medical_history_High_blood_pressure: document.getElementById('mh_hbp').checked ? 1 : 0,
        
        // Family medical history
        family_medical_history_Diabetes: document.getElementById('fmh_diabetes').checked ? 1 : 0,
        family_medical_history_Heart_disease: document.getElementById('fmh_heart').checked ? 1 : 0,
        family_medical_history_High_blood_pressure: document.getElementById('fmh_hbp').checked ? 1 : 0,
        
        // One-hot encoding occupations
        occupation_Student: occupation === 'student' ? 1 : 0,
        occupation_Unemployed: occupation === 'unemployed' ? 1 : 0,
        occupation_White_collar: occupation === 'white_collar' ? 1 : 0
    };

    console.log(payload)

    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        const data = await response.json();
        
        document.getElementById('result-container').classList.remove('hidden');
        document.getElementById('quote-value').innerText = data.charges.toLocaleString();
        document.getElementById('visualization-container').classList.remove('hidden');

        // Fetch stats for comparison (or use hardcoded averages if stats endpoint is slow)
        const statsRes = await fetch('/api/predictions_stats');
        const stats = await statsRes.json();
        const avgCharges = stats.mean_charges || 13270; 

        updateVisuals(data.charges, avgCharges, payload);
    } catch (error) {
        alert("Error making prediction: " + error);
    }
});

function updateVisuals(userQuote, avgQuote, payload) {
    const ctx1 = document.getElementById('comparisonChart').getContext('2d');
    const ctx2 = document.getElementById('riskRadarChart').getContext('2d');

    // 1. Comparison Bar Chart
    if (comparisonChart) comparisonChart.destroy();
    comparisonChart = new Chart(ctx1, {
        type: 'bar',
        data: {
            labels: ['Your Quote', 'Market Average'],
            datasets: [{
                label: 'Insurance Charges ($)',
                data: [userQuote, avgQuote],
                backgroundColor: ['#3498db', '#bdc3c7']
            }]
        },
        options: {
            responsive: true,
            plugins: { title: { display: true, text: 'Quote Comparison' } }
        }
    });

    // 2. Risk Factor Radar Chart
    // Normalizing values roughly: Age/100, BMI/50, Exercise/5
    if (riskRadarChart) riskRadarChart.destroy();
    riskRadarChart = new Chart(ctx2, {
        type: 'radar',
        data: {
            labels: ['Age Impact', 'BMI Impact', 'Exercise Level', 'Children'],
            datasets: [{
                label: 'Your Risk Profile',
                data: [
                    (payload.age / 100) * 10, 
                    (payload.bmi / 50) * 10, 
                    (payload.exercise_frequency / 5) * 10,
                    (payload.children / 5) * 10
                ],
                fill: true,
                backgroundColor: 'rgba(52, 152, 219, 0.2)',
                borderColor: '#3498db',
                pointBackgroundColor: '#3498db',
            }]
        },
        options: {
            responsive: true,
            scales: { r: { suggestMin: 0, suggestMax: 10 } },
            plugins: { title: { display: true, text: 'Feature Impact Overview' } }
        }
    });
}

// Example: How to call it for your prediction results
async function handlePrediction(data, payload) {
    document.getElementById('visualization-container').classList.remove('hidden');

    // Comparison Chart
    renderGenericChart('comparisonChart', {
        type: 'bar',
        data: {
            labels: ['Your Quote', 'Avg. Quote'],
            datasets: [{
                label: 'Charges ($)',
                data: [data.charges, 13270],
                backgroundColor: ['#3498db', '#ecf0f1']
            }]
        },
        options: {
            plugins: { title: { display: true, text: 'Quote vs Market Average' } }
        }
    });

    // Risk Radar
    renderGenericChart('riskRadarChart', {
        type: 'radar',
        data: {
            labels: ['Age', 'BMI', 'Exercise', 'Children'],
            datasets: [{
                label: 'Your Risk Factor',
                data: [payload.age, payload.bmi, payload.exercise_frequency * 10, payload.children * 10],
                borderColor: '#e74c3c',
                backgroundColor: 'rgba(231, 76, 60, 0.2)'
            }]
        }
    });
}

// --- View 2: Fetch Statistics ---
async function fetchStatistics() {
    try {
        const response = await fetch('/api/stats');
        const data = await response.json();
        
        document.getElementById('stats-container').innerHTML = `
            <ul>
                <li><strong>Total Records:</strong> ${data.total_records}</li>
                <li><strong>Average Age:</strong> ${data.average_age}</li>
                <li><strong>Average BMI:</strong> ${data.average_bmi}</li>
                <li><strong>Smoker Percentage:</strong> ${data.smoker_percentage}%</li>
                <li><strong>Average Charges:</strong> $${data.average_charges.toLocaleString()}</li>
            </ul>
        `;
    } catch (error) {
        document.getElementById('stats-container').innerHTML = `<p style="color:red">Error loading statistics.</p>`;
    }
}