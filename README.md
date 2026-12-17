# Profile Card Generator

A full-stack web application that validates profile details on a Flask backend and renders a styled profile card safely from the JSON server response. Supports both `https://` image URLs and local image file uploads (PNG, JPEG, GIF, WebP).

## Screenshots

### Valid submission (with HTML safely shown as plain text)

![Valid profile card submission](screenshots/valid-submission.png)

### Invalid submission (server-side 400 validation errors)

![Invalid profile submission showing validation errors](screenshots/invalid-submission.png)

## Built with

- Python & Flask (REST API and server-side validation)
- HTML, CSS, and Vanilla JavaScript (`fetch`, `document.createElement`, `textContent`)

## Setup and Run

Requirements: Python 3.10 or newer.

### Windows (PowerShell)

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python app.py
```

### macOS / Linux

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Then open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.

## API

| Method | Path | What it does |
|---|---|---|
| `GET` | `/` | Serves the Profile Card Generator page |
| `POST` | `/profile` | Validates a JSON profile (`name`, `bio`, `image_url`) and returns the cleaned profile (`200`) or field-level errors (`400`) |
| `POST` | `/upload` | Validates an uploaded image file (magic-byte check for PNG/JPEG/GIF/WebP, max 5 MB) and returns its `/static/uploads/...` path |

### Validation Rules (`POST /profile`)

- **`name`**: required string, 1–60 characters (after trimming whitespace)
- **`bio`**: required string, 1–280 characters (after trimming whitespace)
- **`image_url`**: required string, up to 500 characters; must start with `https://` or reference a valid server-saved upload in `/static/uploads/`
- Non-JSON or non-object request bodies return `400` with `{"errors": {"form": "Send the profile as a JSON object."}}`

## How It Was Tested

1. **Automated API contract checks** — started the server and ran `python check_profile.py` from the parent task folder:
   ```text
   23 passed, 0 failed
   ```
2. **Upload validation tests** — verified `POST /upload` rejects non-image payloads (`400`), accepts valid PNG files (`200`), and `POST /profile` accepts real uploaded paths while rejecting forged `/static/uploads/...` paths (`400`).
3. **Browser verification** — confirmed:
   - Invalid input returns HTTP `400` and displays clear per-field error messages.
   - HTML typed into the form (e.g., `<b>hi</b>`) is rendered literally as text via `textContent` (no `<b>` DOM element created).
   - The profile card is built directly from the `POST /profile` JSON response.

## Project Structure

```text
app.py                          Flask server, validation, and API routes
requirements.txt                Python dependencies (flask>=3.0)
screenshots/
  valid-submission.png          Screenshot of a valid profile card
  invalid-submission.png        Screenshot of server-side 400 validation errors
static/
  index.html                    Profile form and card container
  app.js                        Fetch client, upload handling, and safe DOM card builder
  style.css                     Responsive layout, form, dropzone, and card styles
```

## What I Learned

- **Server-side validation is the real source of truth**: even with browser input attributes (`maxlength`, `type="url"`), validating types, lengths, and URL schemes in Flask protects against direct API requests.
- **Preventing XSS with `textContent`**: returning raw stripped text from the API and building DOM nodes with `document.createElement` + `textContent` avoids both XSS execution and double-escaping bugs (`&lt;b&gt;`).
- **Safe file uploads**: checking magic bytes on the server instead of trusting filenames or MIME headers ensures only real raster images are stored and served.

## Credits

- Starter layout and practice avatar images provided by VirtualWorks Full Stack Development Internship (Task 2).
