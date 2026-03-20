"""
Fine-tune BERT-base on financial news headlines.
Dataset: Financial PhraseBank + Reuters/Bloomberg headlines
Author: Tirth Thakkar
"""

import os
import json
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import f1_score, classification_report
import torch
from torch.utils.data import Dataset, DataLoader
from transformers import (
    BertTokenizer,
    BertForSequenceClassification,
    AdamW,
    get_linear_schedule_with_warmup,
)

# ── Config ─────────────────────────────────────────────────────────────────────

CONFIG = {
    "model_name": "bert-base-uncased",
    "num_labels": 3,
    "max_length": 128,
    "batch_size": 32,
    "num_epochs": 4,
    "learning_rate": 2e-5,
    "warmup_ratio": 0.1,
    "seed": 42,
    "output_dir": "models/bert-financial-sentiment",
}

LABEL2ID = {"positive": 0, "neutral": 1, "negative": 2}
ID2LABEL = {v: k for k, v in LABEL2ID.items()}

torch.manual_seed(CONFIG["seed"])

# ── Dataset ────────────────────────────────────────────────────────────────────

class FinancialHeadlineDataset(Dataset):
    def __init__(self, texts, labels, tokenizer, max_length):
        self.encodings = tokenizer(
            texts,
            truncation=True,
            padding="max_length",
            max_length=max_length,
            return_tensors="pt",
        )
        self.labels = torch.tensor(labels, dtype=torch.long)

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        return {
            "input_ids": self.encodings["input_ids"][idx],
            "attention_mask": self.encodings["attention_mask"][idx],
            "labels": self.labels[idx],
        }

# ── Data Loading ───────────────────────────────────────────────────────────────

def load_data(data_path: str = "data/headlines.csv") -> pd.DataFrame:
    """
    Expects a CSV with columns: text, label
    label ∈ {positive, neutral, negative}
    """
    if not Path(data_path).exists():
        print(f"⚠️  {data_path} not found. Generating synthetic demo data...")
        return generate_demo_data()
    df = pd.read_csv(data_path)
    assert "text" in df.columns and "label" in df.columns
    print(f"✅ Loaded {len(df)} samples from {data_path}")
    print(df["label"].value_counts())
    return df

def generate_demo_data(n=500) -> pd.DataFrame:
    """Synthetic demo data for testing the pipeline."""
    templates = {
        "positive": [
            "{ticker} surges {pct}% after record earnings beat",
            "{ticker} upgraded to buy, analysts raise price target to ${price}",
            "{ticker} reports {pct}% revenue growth, shares rally",
            "Strong Q{q} results boost {ticker} to all-time high",
            "{ticker} secures ${b}B contract, stock rises {pct}%",
        ],
        "negative": [
            "{ticker} misses earnings, shares drop {pct}% in after-hours",
            "{ticker} announces layoffs of {n}K employees amid restructuring",
            "{ticker} faces {pct}% revenue decline, guidance cut",
            "Analysts downgrade {ticker} amid growing debt concerns",
            "{ticker} recalls products, stock falls {pct}% on safety fears",
        ],
        "neutral": [
            "{ticker} reports Q{q} results in line with expectations",
            "{ticker} announces leadership transition, CEO to retire",
            "Fed holds rates steady; market reaction muted",
            "{ticker} completes acquisition of {target} for ${b}B",
            "{ticker} schedules annual investor day for next month",
        ],
    }
    tickers = ["AAPL", "TSLA", "AMZN", "MSFT", "NVDA", "GOOG", "META", "JPM"]
    rows = []
    for label, tmpl_list in templates.items():
        for _ in range(n // 3):
            tmpl = np.random.choice(tmpl_list)
            text = tmpl.format(
                ticker=np.random.choice(tickers),
                pct=np.random.randint(2, 25),
                price=np.random.randint(100, 900),
                b=round(np.random.uniform(0.5, 50), 1),
                n=np.random.randint(1, 20),
                q=np.random.randint(1, 5),
                target=np.random.choice(tickers),
            )
            rows.append({"text": text, "label": label})
    df = pd.DataFrame(rows).sample(frac=1, random_state=42).reset_index(drop=True)
    df.to_csv("data/headlines_demo.csv", index=False)
    print(f"✅ Generated {len(df)} synthetic samples → data/headlines_demo.csv")
    return df

# ── Training ───────────────────────────────────────────────────────────────────

def train():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"🖥️  Device: {device}")

    df = load_data()
    df["label_id"] = df["label"].map(LABEL2ID)

    train_df, val_df = train_test_split(
        df, test_size=0.15, stratify=df["label_id"], random_state=CONFIG["seed"]
    )
    print(f"Train: {len(train_df)} | Val: {len(val_df)}")

    tokenizer = BertTokenizer.from_pretrained(CONFIG["model_name"])
    model = BertForSequenceClassification.from_pretrained(
        CONFIG["model_name"],
        num_labels=CONFIG["num_labels"],
        id2label=ID2LABEL,
        label2id=LABEL2ID,
    ).to(device)

    train_ds = FinancialHeadlineDataset(
        train_df["text"].tolist(), train_df["label_id"].tolist(), tokenizer, CONFIG["max_length"]
    )
    val_ds = FinancialHeadlineDataset(
        val_df["text"].tolist(), val_df["label_id"].tolist(), tokenizer, CONFIG["max_length"]
    )

    train_loader = DataLoader(train_ds, batch_size=CONFIG["batch_size"], shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=CONFIG["batch_size"])

    optimizer = AdamW(model.parameters(), lr=CONFIG["learning_rate"], weight_decay=0.01)
    total_steps = len(train_loader) * CONFIG["num_epochs"]
    scheduler = get_linear_schedule_with_warmup(
        optimizer,
        num_warmup_steps=int(CONFIG["warmup_ratio"] * total_steps),
        num_training_steps=total_steps,
    )

    best_f1 = 0
    history = []

    for epoch in range(CONFIG["num_epochs"]):
        # — Train
        model.train()
        train_loss = 0
        for batch in train_loader:
            optimizer.zero_grad()
            out = model(
                input_ids=batch["input_ids"].to(device),
                attention_mask=batch["attention_mask"].to(device),
                labels=batch["labels"].to(device),
            )
            out.loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            scheduler.step()
            train_loss += out.loss.item()

        # — Evaluate
        model.eval()
        all_preds, all_labels = [], []
        val_loss = 0
        with torch.no_grad():
            for batch in val_loader:
                out = model(
                    input_ids=batch["input_ids"].to(device),
                    attention_mask=batch["attention_mask"].to(device),
                    labels=batch["labels"].to(device),
                )
                val_loss += out.loss.item()
                preds = torch.argmax(out.logits, dim=-1).cpu().numpy()
                all_preds.extend(preds)
                all_labels.extend(batch["labels"].numpy())

        f1 = f1_score(all_labels, all_preds, average="macro")
        print(f"Epoch {epoch+1}/{CONFIG['num_epochs']} | "
              f"Train Loss: {train_loss/len(train_loader):.4f} | "
              f"Val Loss: {val_loss/len(val_loader):.4f} | "
              f"Macro F1: {f1:.4f}")
        history.append({"epoch": epoch + 1, "train_loss": train_loss / len(train_loader),
                        "val_loss": val_loss / len(val_loader), "f1": f1})

        if f1 > best_f1:
            best_f1 = f1
            Path(CONFIG["output_dir"]).mkdir(parents=True, exist_ok=True)
            model.save_pretrained(CONFIG["output_dir"])
            tokenizer.save_pretrained(CONFIG["output_dir"])
            print(f"  💾 Saved best model (F1={best_f1:.4f})")

    print("\n" + classification_report(all_labels, all_preds, target_names=list(LABEL2ID.keys())))
    with open(f"{CONFIG['output_dir']}/training_history.json", "w") as f:
        json.dump({"config": CONFIG, "history": history, "best_f1": best_f1}, f, indent=2)
    print(f"\n✅ Training complete. Best Macro F1: {best_f1:.4f}")

if __name__ == "__main__":
    train()
