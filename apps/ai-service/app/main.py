from fastapi import FastAPI, Response, UploadFile, File, Request
from fastapi.responses import JSONResponse
from PIL import Image
import io
import torch
from transformers import BlipProcessor, BlipForConditionalGeneration
from torchvision import models, transforms
import os
from glob import glob
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize
import re

app = FastAPI()

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# Lazy globals
_blip_processor = None
_blip_model = None
_rf_model = None
_issue_model = None
_dept_model = None
_model_paths = {
    'real_fake': None,
    'issue': None,
    'dept': None,
}

def _find_model_path(candidates):
    # 1) MODEL_DIR override
    base = os.getenv('MODEL_DIR')
    if base:
        for name in candidates:
            p = os.path.join(base, name)
            if os.path.exists(p):
                return p
    # 2) cwd direct
    for name in candidates:
        if os.path.exists(name):
            return name
    # 3) glob for variants like "(1)"
    for name in candidates:
        stem = name.replace('.pth', '')
        matches = glob(f"{stem}*.pth")
        if matches:
            return matches[0]
    # 4) repo root (two levels up) common path
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
    for name in candidates:
        p = os.path.join(root, name)
        if os.path.exists(p):
            return p
    return None
_preprocess = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.5, 0.5, 0.5], [0.5, 0.5, 0.5]),
])


def get_blip():
    global _blip_processor, _blip_model
    if _blip_processor is None or _blip_model is None:
        _blip_processor = BlipProcessor.from_pretrained("Salesforce/blip-image-captioning-base")
        _blip_model = BlipForConditionalGeneration.from_pretrained("Salesforce/blip-image-captioning-base").to(device)
    return _blip_processor, _blip_model


def caption_to_hashtags(caption: str):
    nltk.download('punkt', quiet=True)
    nltk.download('stopwords', quiet=True)
    caption = caption.lower()
    caption = re.sub(r'[^\w\s]', '', caption)
    tokens = word_tokenize(caption)
    stop_words = set(stopwords.words('english'))
    filtered_tokens = [w for w in tokens if w not in stop_words and len(w) > 2]
    return [f"#{w}" for w in filtered_tokens]


def get_real_fake_model():
    global _rf_model
    if _rf_model is not None:
        return _rf_model
    path = _model_paths['real_fake'] or _find_model_path([
        'real_vs_fake_classifier.pth', 'real_vs_fake_classifier (1).pth'
    ])
    try:
        state = torch.load(path, map_location=device)
        # Attempt to infer num_classes from checkpoint
        # Works if state contains 'fc.weight'
        num_classes = None
        for k, v in state.items():
            if k.endswith('fc.weight') and v.dim() == 2:
                num_classes = v.shape[0]
                break
        model = models.resnet18(weights=None)
        in_features = model.fc.in_features
        model.fc = torch.nn.Linear(in_features, num_classes or 2)
        model.load_state_dict(state, strict=False)
        model.to(device)
        model.eval()
        _rf_model = model
        _model_paths['real_fake'] = path
    except Exception as e:
        _rf_model = False  # sentinel meaning unavailable
    return _rf_model


def _load_resnet18_from_state(path: str):
    state = torch.load(path, map_location=device)
    # infer out features from 'fc.weight'
    num_classes = None
    for k, v in state.items():
        if k.endswith('fc.weight') and v.dim() == 2:
            num_classes = v.shape[0]
            break
    model = models.resnet18(weights=None)
    in_features = model.fc.in_features
    model.fc = torch.nn.Linear(in_features, num_classes or 2)
    model.load_state_dict(state, strict=False)
    model.to(device)
    model.eval()
    return model, (num_classes or 2)


def get_issue_model():
    global _issue_model
    if _issue_model is not None:
        return _issue_model
    path = _model_paths['issue'] or _find_model_path([
        'civic_issue_classifier.pth', 'civic_issue_classifier (1).pth'
    ])
    try:
        model, n = _load_resnet18_from_state(path)
        _issue_model = (model, n)
        _model_paths['issue'] = path
    except Exception:
        _issue_model = False
    return _issue_model

def get_dept_model():
    global _dept_model
    if _dept_model is not None:
        return _dept_model
    path = _model_paths['dept'] or _find_model_path([
        'department_classifier.pth', 'department_classifier (1).pth'
    ])
    try:
        model, n = _load_resnet18_from_state(path)
        _dept_model = (model, n)
        _model_paths['dept'] = path
    except Exception:
        _dept_model = False
    return _dept_model


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/infer")
async def infer_octet(request: Request):
    # Accept raw octet-stream payloads
    try:
        raw = await request.body()
        image = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        return JSONResponse({"error": "Invalid image"}, status_code=400)

    processor, model = get_blip()
    inputs = processor(images=image, return_tensors="pt").to(device)
    out = model.generate(**inputs, max_new_tokens=20)
    caption = processor.decode(out[0], skip_special_tokens=True)
    hashtags = caption_to_hashtags(caption)

    # Real vs Fake from provided checkpoint if available
    real_fake = "real"
    rf = get_real_fake_model()
    if rf not in (None, False):
        with torch.no_grad():
            t = _preprocess(image).unsqueeze(0).to(device)
            logits = rf(t)
            pred = int(torch.argmax(logits, dim=1).item())
            real_fake = "real" if pred == 1 else "fake"

    # Civic issue prediction from provided checkpoint if available
    civic_issue = None
    issue_m = get_issue_model()
    if issue_m not in (None, False):
        model, n = issue_m
        with torch.no_grad():
            t = _preprocess(image).unsqueeze(0).to(device)
            logits = model(t)
            pred = int(torch.argmax(logits, dim=1).item())
        # Map indices to class names. If unknown, fall back to heuristic.
        # Expected order based on notebook (7 classes):
        idx_to_issue = [
            'garbage','pothole','sewer','streetlight','waterlogging','illegal_dumping','dead_animals'
        ]
        if n <= len(idx_to_issue):
            civic_issue = idx_to_issue[pred]

    if civic_issue is None:
        lower = caption.lower()
        def contains_any(words):
            return any(w in lower for w in words)
        civic_issue = "garbage"
        if contains_any(["pothole", "road"]):
            civic_issue = "pothole"
        elif contains_any(["sewer", "drain"]):
            civic_issue = "sewer"
        elif contains_any(["light", "streetlight", "street light"]):
            civic_issue = "streetlight"
        elif contains_any(["water", "flood", "waterlogging"]):
            civic_issue = "waterlogging"
        elif contains_any(["dump", "illegal"]):
            civic_issue = "illegal_dumping"
        elif contains_any(["animal", "dead"]):
            civic_issue = "dead_animals"

    # Department prediction using checkpoint if present; fallback mapping otherwise
    dept_map_fallback = {
        "garbage": "Sanitation",
        "pothole": "Roads",
        "sewer": "Water & Drainage",
        "streetlight": "Electricity",
        "waterlogging": "Water & Drainage",
        "illegal_dumping": "Building",
        "dead_animals": "Civic Admin",
    }
    department = None
    dept_m = get_dept_model()
    if dept_m not in (None, False):
        model, n = dept_m
        with torch.no_grad():
            t = _preprocess(image).unsqueeze(0).to(device)
            logits = model(t)
            pred = int(torch.argmax(logits, dim=1).item())
        # Map a small set of departments; best-effort
        idx_to_dept = ['Sanitation','Roads','Water & Drainage','Electricity','Building','Civic Admin','Other']
        if pred < len(idx_to_dept):
            department = idx_to_dept[pred]
    if department is None:
        department = dept_map_fallback.get(civic_issue, "Civic Admin")

    return {
        "caption": caption,
        "hashtags": hashtags,
        "civic_issue": civic_issue,
        "department": department,
        "real_fake": real_fake,
    }


@app.post("/infer-multipart")
async def infer_multipart(file: UploadFile = File(...)):
    try:
        content = await file.read()
        image = Image.open(io.BytesIO(content)).convert("RGB")
    except Exception:
        return JSONResponse({"error": "Invalid image"}, status_code=400)
    processor, model = get_blip()
    inputs = processor(images=image, return_tensors="pt").to(device)
    out = model.generate(**inputs, max_new_tokens=20)
    caption = processor.decode(out[0], skip_special_tokens=True)
    hashtags = caption_to_hashtags(caption)
    return {"caption": caption, "hashtags": hashtags}

