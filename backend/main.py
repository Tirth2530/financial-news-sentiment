"""
Financial News Sentiment Classifier — FastAPI Backend
Author: Tirth Thakkar
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import random
import time
from datetime import datetime, timedelta

app = FastAPI(
    title="Financial News Sentiment Classifier",
    description="BERT-based sentiment analysis for financial headlines",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Schemas ────────────────────────────────────────────────────────────────────

class HeadlineRequest(BaseModel):
    text: str
    ticker: Optional[str] = None

class BatchRequest(BaseModel):
    headlines: List[HeadlineRequest]

class SentimentResult(BaseModel):
    text: str
    ticker: Optional[str]
    sentiment: str          # "positive" | "neutral" | "negative"
    confidence: float
    scores: dict            # {"positive": float, "neutral": float, "negative": float}
    processing_time_ms: float
    timestamp: str

class BatchResult(BaseModel):
    results: List[SentimentResult]
    summary: dict
    total_time_ms: float

# ── Model Loading ──────────────────────────────────────────────────────────────

MODEL_LOADED = False
tokenizer = None
model = None

def load_model():
    global MODEL_LOADED, tokenizer, model
    try:
        from transformers import BertTokenizer, BertForSequenceClassification
        import torch
        tokenizer = BertTokenizer.from_pretrained("ProsusAI/finbert")
        model = BertForSequenceClassification.from_pretrained("ProsusAI/finbert")
        model.eval()
        MODEL_LOADED = True
        print("✅ FinBERT model loaded successfully")
    except Exception as e:
        print(f"⚠️  Model not loaded ({e}). Running in demo mode.")
        MODEL_LOADED = False

load_model()

# ── Inference ──────────────────────────────────────────────────────────────────

LABEL_MAP = {0: "positive", 1: "negative", 2: "neutral"}

def predict_sentiment(text: str) -> dict:
    start = time.time()

    if MODEL_LOADED and tokenizer and model:
        import torch
        inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
        with torch.no_grad():
            outputs = model(**inputs)
        probs = torch.softmax(outputs.logits, dim=-1).squeeze().tolist()
        # FinBERT: 0=positive, 1=negative, 2=neutral
        scores = {
            "positive": round(probs[0], 4),
            "negative": round(probs[1], 4),
            "neutral":  round(probs[2], 4),
        }
    else:
        # Demo mode: rule-based heuristic for plausible results
        text_lower = text.lower()
        pos_words = ["surge", "soar", "beat", "record", "growth", "profit", "gain", "rise", "rally", "upgrade", "strong", "bull"]
        neg_words = ["crash", "fall", "miss", "loss", "decline", "cut", "warn", "risk", "bear", "layoff", "debt", "bankrupt"]
        pos_score = sum(1 for w in pos_words if w in text_lower)
        neg_score = sum(1 for w in neg_words if w in text_lower)
        base = [0.33, 0.33, 0.34]
        if pos_score > neg_score:
            base = [0.60 + random.uniform(0, 0.25), random.uniform(0.05, 0.15), random.uniform(0.05, 0.20)]
        elif neg_score > pos_score:
            base = [random.uniform(0.05, 0.15), 0.60 + random.uniform(0, 0.25), random.uniform(0.05, 0.20)]
        else:
            base = [random.uniform(0.15, 0.30), random.uniform(0.15, 0.30), 0.40 + random.uniform(0, 0.25)]
        total = sum(base)
        scores = {
            "positive": round(base[0] / total, 4),
            "negative": round(base[1] / total, 4),
            "neutral":  round(base[2] / total, 4),
        }

    sentiment = max(scores, key=scores.get)
    confidence = scores[sentiment]
    elapsed = round((time.time() - start) * 1000, 2)
    return {"sentiment": sentiment, "confidence": confidence, "scores": scores, "processing_time_ms": elapsed}

# ── Routes ─────────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"status": "ok", "model_loaded": MODEL_LOADED, "version": "1.0.0"}

@app.get("/health")
def health():
    return {"status": "healthy", "model_loaded": MODEL_LOADED, "timestamp": datetime.utcnow().isoformat()}

@app.post("/predict", response_model=SentimentResult)
def predict(req: HeadlineRequest):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")
    result = predict_sentiment(req.text)
    return SentimentResult(
        text=req.text,
        ticker=req.ticker,
        timestamp=datetime.utcnow().isoformat(),
        **result,
    )

@app.post("/predict/batch", response_model=BatchResult)
def predict_batch(req: BatchRequest):
    if not req.headlines:
        raise HTTPException(status_code=400, detail="No headlines provided")
    if len(req.headlines) > 50:
        raise HTTPException(status_code=400, detail="Max 50 headlines per batch")
    start = time.time()
    results = []
    for h in req.headlines:
        result = predict_sentiment(h.text)
        results.append(SentimentResult(
            text=h.text,
            ticker=h.ticker,
            timestamp=datetime.utcnow().isoformat(),
            **result,
        ))
    total_time = round((time.time() - start) * 1000, 2)
    counts = {"positive": 0, "neutral": 0, "negative": 0}
    for r in results:
        counts[r.sentiment] += 1
    summary = {
        "total": len(results),
        "counts": counts,
        "avg_confidence": round(sum(r.confidence for r in results) / len(results), 4),
    }
    return BatchResult(results=results, summary=summary, total_time_ms=total_time)

@app.get("/demo/headlines")
def demo_headlines():
    """Sample headlines for demo purposes."""
    samples = [
        {"text": "Apple surges to record high after blowout earnings beat", "ticker": "AAPL"},
        {"text": "Fed signals potential rate cuts amid cooling inflation data", "ticker": "SPY"},
        {"text": "Tesla shares crash 12% after missing delivery targets", "ticker": "TSLA"},
        {"text": "Goldman Sachs upgrades NVIDIA to buy with $900 price target", "ticker": "NVDA"},
        {"text": "Amazon announces major layoffs in cloud division", "ticker": "AMZN"},
        {"text": "JPMorgan reports record quarterly profit on strong trading revenue", "ticker": "JPM"},
        {"text": "Oil prices decline as OPEC raises production outlook", "ticker": "OIL"},
        {"text": "Microsoft Azure revenue growth slows, shares fall in after-hours", "ticker": "MSFT"},
        {"text": "Bitcoin rallies above $70,000 as ETF inflows accelerate", "ticker": "BTC"},
        {"text": "Meta stock rises after AI investments show early returns", "ticker": "META"},
    ]
    return {"headlines": samples}
