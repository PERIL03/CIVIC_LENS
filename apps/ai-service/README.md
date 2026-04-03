## Civic Lens AI Service

FastAPI service exposing `/infer` for image caption + hashtags + coarse civic issue mapping.

Run locally:

```
python -m venv .venv && source .venv/bin/activate
pip install --upgrade pip
pip install fastapi uvicorn torch torchvision transformers timm pillow numpy nltk
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Test:

```
curl -s -X POST --data-binary @sample.jpg -H 'content-type: application/octet-stream' http://127.0.0.1:8000/infer | jq
```
