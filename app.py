r"""Profile Card Generator Flask application.

Run it:
    Windows:        python -m venv .venv
                    .venv\Scripts\python -m pip install -r requirements.txt
                    .venv\Scripts\python app.py
    macOS / Linux:  python3 -m venv .venv
                    .venv/bin/python -m pip install -r requirements.txt
                    .venv/bin/python app.py
Then open http://127.0.0.1:5000
"""
import os
from pathlib import Path
import re
import uuid

from flask import Flask, jsonify, request

MAX_NAME = 60
MAX_BIO = 280
MAX_URL = 500
MAX_UPLOAD_BYTES = 5 * 1024 * 1024

UPLOAD_DIR = Path(__file__).resolve().parent / "static" / "uploads"
UPLOAD_URL_PATTERN = re.compile(r"^/static/uploads/([0-9a-f]{32}\.(?:png|jpg|gif|webp))$")

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES


def detect_image_ext(data):
    """Identify supported raster image formats from file magic bytes."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def is_valid_image_url(value):
    """Allow https:// URLs or server-saved upload paths that exist on disk."""
    if value.startswith("https://") and len(value) > len("https://"):
        return True
    match = UPLOAD_URL_PATTERN.match(value)
    if match:
        candidate = (UPLOAD_DIR / match.group(1)).resolve()
        return candidate.parent == UPLOAD_DIR.resolve() and candidate.is_file()
    return False


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify({"error": "Image file must be smaller than 5 MB."}), 413


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.post("/upload")
def upload_image():
    uploaded = request.files.get("image")
    if uploaded is None or not uploaded.filename:
        return jsonify({"error": "Choose an image file to upload."}), 400

    raw = uploaded.read(MAX_UPLOAD_BYTES + 1)
    if not raw:
        return jsonify({"error": "The selected file is empty."}), 400
    if len(raw) > MAX_UPLOAD_BYTES:
        return jsonify({"error": "Image file must be smaller than 5 MB."}), 413

    ext = detect_image_ext(raw[:16])
    if ext is None:
        return jsonify({"error": "Upload a valid PNG, JPEG, GIF, or WebP image."}), 400

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}{ext}"
    (UPLOAD_DIR / filename).write_bytes(raw)
    return jsonify({"image_url": f"/static/uploads/{filename}"}), 200


def validate(data):
    """Validate incoming profile JSON and return (profile, errors)."""
    if not isinstance(data, dict):
        return None, {"form": "Send the profile as a JSON object."}

    errors = {}
    profile = {}

    rules = [
        ("name", "Name", MAX_NAME),
        ("bio", "Bio", MAX_BIO),
        ("image_url", "Image URL", MAX_URL),
    ]

    for key, label, max_len in rules:
        value = data.get(key)
        if value is None:
            errors[key] = f"{label} is required."
            continue
        if not isinstance(value, str):
            errors[key] = f"{label} must be text."
            continue

        cleaned = value.strip()
        if not cleaned:
            errors[key] = f"{label} is required."
            continue
        if len(cleaned) > max_len:
            errors[key] = f"{label} must be at most {max_len} characters."
            continue
        if key == "image_url" and not is_valid_image_url(cleaned):
            errors[key] = "Use an image address that starts with https:// or upload an image."
            continue

        profile[key] = cleaned

    return profile, errors


@app.post("/profile")
def create_profile():
    profile, errors = validate(request.get_json(silent=True))
    if errors:
        return jsonify({"errors": errors}), 400
    return jsonify(profile), 200


if __name__ == "__main__":
    app.run(debug=True, port=int(os.environ.get("PORT", "5000")))
