# test_gemini.py
import os, requests, time
from dotenv import load_dotenv

load_dotenv()
key = os.environ.get("GEMINI_API_KEY")

# CHANGED: primary + fallback model, retry with backoff
MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash"]
payload = {"contents": [{"parts": [{"text": "Say hello in one word"}]}]}

def call_gemini():
    for model in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        for attempt in range(3):  # 3 retries per model
            res = requests.post(url, json=payload)
            if res.status_code == 200:
                return model, res.json()
            if res.status_code == 503:
                print(f"{model} overloaded, retry {attempt+1}/3...")
                time.sleep(2 * (attempt + 1))  # backoff: 2s, 4s, 6s
                continue
            break  # other errors (400/403) — don't retry, try next model
        print(f"{model} failed, trying next model...")
    return None, None

model_used, data = call_gemini()

if data:
    try:
        output_text = data["candidates"][0]["content"]["parts"][0]["text"]
        print(f"[{model_used}] Gemini says:", output_text)
    except (KeyError, IndexError):
        print("Couldn't extract text, full response:", data)
else:
    print("All models failed after retries.")