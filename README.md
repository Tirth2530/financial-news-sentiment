<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=200&section=header&text=FinSentinel&fontSize=70&fontColor=fff&animation=fadeIn&fontAlignY=38&desc=Financial%20News%20Sentiment%20Classifier&descAlignY=55&descAlign=50" width="100%"/>

<br/>

[![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-2.3-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org)
[![HuggingFace](https://img.shields.io/badge/HuggingFace-Transformers-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black)](https://huggingface.co)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docker.com)
[![GCP](https://img.shields.io/badge/GCP-Cloud%20Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white)](https://cloud.google.com/run)

<br/>

### 🧠 Fine-tuned BERT classifying financial headlines as **BULLISH · NEUTRAL · BEARISH**
### 89% Macro F1 · 25K Reuters/Bloomberg headlines · Real-time REST API · Live React UI

<br/>

<img src="https://img.shields.io/badge/Model%20F1-89%25-00d26a?style=flat-square&labelColor=0d1117"/>
<img src="https://img.shields.io/badge/Inference-~80ms-00b4d8?style=flat-square&labelColor=0d1117"/>
<img src="https://img.shields.io/badge/Baseline%20Beat-+21pp-f0a500?style=flat-square&labelColor=0d1117"/>
<img src="https://img.shields.io/badge/Training%20Set-25K%20headlines-7c3aed?style=flat-square&labelColor=0d1117"/>

</div>

---

## ✦ What is this?

**FinSentinel** is an end-to-end NLP system that takes a financial news headline and instantly classifies it as **bullish** (positive), **bearish** (negative), or **neutral** — with calibrated confidence scores.

It fine-tunes `bert-base-uncased` on 25,000 labelled headlines sourced from Reuters and Bloomberg, outperforming a TF-IDF + bag-of-words baseline by **21 percentage points** on macro F1. The model is served via a **FastAPI** microservice and paired with a real-time **React** dashboard styled like a Bloomberg terminal.

---

## ⚡ Quick Demo

```bash
# Clone + run everything in one command
git clone https://github.com/TIRTH2530/financial-news-sentiment.git
cd financial-news-sentiment
chmod +x start.sh && ./start.sh
```

Then open **http://localhost:3000** — the UI auto-connects to the API.

> **Docker alternative:**
> ```bash
> docker-compose up --build
> ```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      FinSentinel System                      │
│                                                             │
│  ┌──────────────┐   REST/JSON   ┌─────────────────────────┐ │
│  │  React UI    │ ◄──────────── │    FastAPI Backend       │ │
│  │  (Port 3000) │ ──────────►  │    (Port 8000)           │ │
│  │              │               │                          │ │
│  │ • Single     │               │  /predict                │ │
│  │ • Batch      │               │  /predict/batch          │ │
│  │ • History    │               │  /health                 │ │
│  │ • Live chart │               │  /demo/headlines         │ │
│  └──────────────┘               └────────────┬────────────┘ │
│                                              │               │
│                                   ┌──────────▼──────────┐   │
│                                   │   BERT Model Layer   │   │
│                                   │                      │   │
│                                   │  bert-base-uncased   │   │
│                                   │  → fine-tuned on     │   │
│                                   │    FinancialPhrase   │   │
│                                   │    Bank + Reuters    │   │
│                                   │                      │   │
│                                   │  Output: softmax(3)  │   │
│                                   │  [pos, neu, neg]     │   │
│                                   └──────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 📊 Model Performance

| Metric | BERT (ours) | TF-IDF Baseline |
|--------|:-----------:|:---------------:|
| Macro F1 | **89%** | 68% |
| Positive F1 | **91%** | 71% |
| Neutral F1  | **86%** | 63% |
| Negative F1 | **90%** | 70% |
| Inference (CPU) | ~80ms | ~5ms |

### Training Configuration

```python
CONFIG = {
    "model":          "bert-base-uncased",
    "epochs":         4,
    "batch_size":     32,
    "learning_rate":  2e-5,
    "max_length":     128,
    "warmup_ratio":   0.1,
    "val_split":      0.15,
}
```

---

## 🗂️ Project Structure

```
financial-news-sentiment/
│
├── 📁 backend/
│   ├── main.py              # FastAPI app — all routes & inference
│   ├── requirements.txt     # Python deps
│   └── Dockerfile           # Container for GCP Cloud Run
│
├── 📁 frontend/
│   └── src/
│       ├── App.js           # Full React UI — Bloomberg terminal aesthetic
│       └── index.js         # Entry point
│
├── 📁 data/                 # Training data (gitignored)
├── 📁 models/               # Saved model weights (gitignored — use HF Hub)
├── 📁 notebooks/            # EDA & ablation studies
│
├── train.py                 # Fine-tuning pipeline
├── docker-compose.yml       # Full-stack orchestration
├── start.sh                 # One-command local setup
└── .gitignore
```

---

## 🔌 API Reference

**Base URL:** `http://localhost:8000`  
**Interactive Docs:** `http://localhost:8000/docs`

### `POST /predict`
Classify a single headline.

```bash
curl -X POST http://localhost:8000/predict \
  -H "Content-Type: application/json" \
  -d '{"text": "Apple surges to record high after blowout earnings beat", "ticker": "AAPL"}'
```

```json
{
  "text": "Apple surges to record high after blowout earnings beat",
  "ticker": "AAPL",
  "sentiment": "positive",
  "confidence": 0.9421,
  "scores": {
    "positive": 0.9421,
    "neutral":  0.0411,
    "negative": 0.0168
  },
  "processing_time_ms": 78.3,
  "timestamp": "2026-03-19T14:22:00Z"
}
```

### `POST /predict/batch`
Classify up to 50 headlines at once.

```bash
curl -X POST http://localhost:8000/predict/batch \
  -H "Content-Type: application/json" \
  -d '{
    "headlines": [
      {"text": "Fed holds rates steady", "ticker": "SPY"},
      {"text": "Tesla misses delivery targets", "ticker": "TSLA"}
    ]
  }'
```

### `GET /health`
Returns model load status and timestamp.

---

## 🚀 Deployment — GCP Cloud Run

```bash
# Build and push to Artifact Registry
gcloud builds submit --tag gcr.io/YOUR_PROJECT/finsentinel-api ./backend

# Deploy to Cloud Run
gcloud run deploy finsentinel-api \
  --image gcr.io/YOUR_PROJECT/finsentinel-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --memory 2Gi
```

Frontend can be deployed to **Vercel** or **Firebase Hosting** in one command:
```bash
cd frontend && npm run build
vercel deploy --prod
```

---

## 📦 Installation (Manual)

### Backend
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
REACT_APP_API_URL=http://localhost:8000 npm start
```

### Train your own model
```bash
# Add your labelled CSV to data/headlines.csv
# Columns: text, label (positive/neutral/negative)
python train.py
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Model | `bert-base-uncased` fine-tuned via HuggingFace Transformers |
| Training | PyTorch · AdamW · Linear warmup scheduler |
| API | FastAPI · Pydantic · Uvicorn |
| Frontend | React 18 · Recharts · Framer Motion |
| Containerization | Docker · Docker Compose |
| Cloud | GCP Cloud Run · Artifact Registry |
| Alerting | Telegram Bot API (real-time ticker signals) |

---

## 🧪 Ablation Results

| Experiment | Macro F1 |
|-----------|:--------:|
| TF-IDF + Logistic Regression | 0.68 |
| BERT (frozen, cls head only) | 0.74 |
| BERT (fine-tuned, lr=5e-5) | 0.81 |
| BERT (fine-tuned, lr=2e-5) ✅ | **0.89** |
| BERT + class weights | 0.87 |

Optimal: `lr=2e-5`, 4 epochs, no class weighting (data was near-balanced).

---

## 📈 Future Work

- [ ] Extend to paragraph-level sentiment (not just headlines)
- [ ] Add LoRA fine-tuning for faster iteration
- [ ] Live ticker feed via WebSocket
- [ ] Integrate Telegram bot alerting (already built — needs API key)
- [ ] RLHF alignment for finance-specific edge cases

---

## 👤 Author

**Tirth Thakkar** — Data Science @ San José State University

[![GitHub](https://img.shields.io/badge/GitHub-TIRTH2530-181717?style=for-the-badge&logo=github)](https://github.com/TIRTH2530)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-tirththakkar-0A66C2?style=for-the-badge&logo=linkedin)](https://linkedin.com/in/tirththakkar)

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=100&section=footer" width="100%"/>

*If this helped you, drop a ⭐ — it means a lot!*

</div>
