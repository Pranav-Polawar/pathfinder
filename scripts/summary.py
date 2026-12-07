"""Prints counts only (no addresses):  python scripts/summary.py"""
import json, os
from collections import Counter
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
data = json.load(open(os.path.join(root, "data/emails.json")))
print("founders:", len(data))
print("status:", dict(Counter(v["status"] for v in data.values())))
print("patterns among verified:", dict(Counter(v["pattern"] for v in data.values() if v["status"] == "verified")))
for text in ["public commit email", "server confirmed", "rejected all 6", "connection failed", "could not talk", "catch-all domain", "Microsoft 365", "Gravatar", "most common pattern", "aliases"]:
    print(f"{text}: {sum(any(text in e for e in v['evidence']) for v in data.values())}")
