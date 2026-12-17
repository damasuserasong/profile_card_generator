// Calls your Flask API and returns { ok, status, data }. It never throws, so one place handles every error.
async function api(method, url, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  try {
    const res = await fetch(url, options);
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: { error: "Cannot reach the server. Is it running?" } };
  }
}

// Picks a readable message from an error reply such as {"error": "..."} or {"errors": {"name": "..."}}.
function errorText(data) {
  if (data && typeof data.error === "string") return data.error;
  if (data && data.errors && typeof data.errors === "object") return Object.values(data.errors).join(" ");
  return "Something went wrong. Please try again.";
}

// Profile Card Generator client logic.
const form = document.getElementById("profile-form");
const fields = ["name", "bio", "image_url"];
const cardArea = document.getElementById("card-area");
const message = document.getElementById("message");
const bio = document.getElementById("bio");
const submitButton = document.getElementById("create");

const modeUrlBtn = document.getElementById("mode-url");
const modeUploadBtn = document.getElementById("mode-upload");
const urlPanel = document.getElementById("url-panel");
const uploadPanel = document.getElementById("upload-panel");
const imageLabel = document.getElementById("image-label");
const dropzone = document.getElementById("dropzone");
const imageFileInput = document.getElementById("image_file");
const dropzonePrompt = document.getElementById("dropzone-prompt");
const filePreview = document.getElementById("file-preview");
const filePreviewImg = document.getElementById("file-preview-img");
const filePreviewName = document.getElementById("file-preview-name");
const removeFileBtn = document.getElementById("remove-file");

const UPLOAD_PATH_RE = /^\/static\/uploads\/[0-9a-f]{32}\.(?:png|jpg|gif|webp)$/;
let imageMode = "url";
let selectedFile = null;
let uploadedFileRef = null;
let uploadedImageUrl = null;
let previewObjectUrl = null;

function isSafeImageUrl(url) {
  return typeof url === "string" && (url.startsWith("https://") || UPLOAD_PATH_RE.test(url));
}

function setImageMode(mode) {
  imageMode = mode;
  const isUrl = mode === "url";
  modeUrlBtn.classList.toggle("active", isUrl);
  modeUploadBtn.classList.toggle("active", !isUrl);
  modeUrlBtn.setAttribute("aria-selected", String(isUrl));
  modeUploadBtn.setAttribute("aria-selected", String(!isUrl));
  urlPanel.hidden = !isUrl;
  uploadPanel.hidden = isUrl;
  imageLabel.setAttribute("for", isUrl ? "image_url" : "image_file");

  document.getElementById("image_url").classList.remove("invalid");
  document.getElementById("image_url").removeAttribute("aria-invalid");
  dropzone.classList.remove("invalid");
  document.getElementById("image_url-error").textContent = "";
}

modeUrlBtn.addEventListener("click", () => setImageMode("url"));
modeUploadBtn.addEventListener("click", () => setImageMode("upload"));

function clearSelectedFile() {
  selectedFile = null;
  uploadedFileRef = null;
  uploadedImageUrl = null;
  imageFileInput.value = "";
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
  filePreviewImg.removeAttribute("src");
  filePreviewName.textContent = "";
  filePreview.hidden = true;
  dropzonePrompt.hidden = false;
}

function handleFileSelect(file) {
  dropzone.classList.remove("invalid");
  document.getElementById("image_url-error").textContent = "";
  if (!file) {
    clearSelectedFile();
    return;
  }
  selectedFile = file;
  uploadedFileRef = null;
  uploadedImageUrl = null;
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
  }
  previewObjectUrl = URL.createObjectURL(file);
  filePreviewImg.src = previewObjectUrl;
  filePreviewName.textContent = file.name;
  dropzonePrompt.hidden = true;
  filePreview.hidden = false;
}

imageFileInput.addEventListener("change", () => {
  handleFileSelect(imageFileInput.files[0] || null);
});

dropzone.addEventListener("click", (event) => {
  if (event.target === removeFileBtn) return;
  imageFileInput.click();
});

dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    imageFileInput.click();
  }
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  const file = event.dataTransfer && event.dataTransfer.files[0];
  if (file) {
    handleFileSelect(file);
  }
});

removeFileBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  clearSelectedFile();
});

bio.addEventListener("input", () => {
  document.getElementById("bio-count").textContent = `${bio.value.length} / 280`;
});

for (const f of fields) {
  const input = document.getElementById(f);
  input.addEventListener("input", () => {
    input.classList.remove("invalid");
    input.removeAttribute("aria-invalid");
    document.getElementById(`${f}-error`).textContent = "";
  });
}

function clearErrors() {
  for (const f of fields) {
    const input = document.getElementById(f);
    input.classList.remove("invalid");
    input.removeAttribute("aria-invalid");
    document.getElementById(`${f}-error`).textContent = "";
  }
  dropzone.classList.remove("invalid");
  message.textContent = "";
  message.className = "";
}

function showErrors(errors) {
  for (const [field, text] of Object.entries(errors || {})) {
    if (field === "image_url" && imageMode === "upload") {
      dropzone.classList.add("invalid");
    } else {
      const input = document.getElementById(field);
      if (input) {
        input.classList.add("invalid");
        input.setAttribute("aria-invalid", "true");
      }
    }
    const target = document.getElementById(`${field}-error`) || message;
    target.textContent = text;
    target.className = "error";
  }
}

async function uploadSelectedImage(file) {
  if (uploadedFileRef === file && uploadedImageUrl) {
    return { ok: true, image_url: uploadedImageUrl };
  }
  const formData = new FormData();
  formData.append("image", file);
  try {
    const res = await fetch("/upload", { method: "POST", body: formData });
    const data = await res.json().catch(() => null);
    if (res.ok && data && typeof data.image_url === "string") {
      uploadedFileRef = file;
      uploadedImageUrl = data.image_url;
      return { ok: true, image_url: data.image_url };
    }
    return { ok: false, error: errorText(data) };
  } catch (err) {
    return { ok: false, error: "Cannot reach the server. Is it running?" };
  }
}

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function createAvatarFallback(name) {
  const fallback = document.createElement("div");
  fallback.className = "avatar-fallback";
  fallback.setAttribute("role", "img");
  fallback.setAttribute("aria-label", name || "Profile avatar");
  fallback.textContent = getInitials(name);
  return fallback;
}

function buildCard(profile) {
  const card = document.createElement("article");
  card.className = "card";

  if (isSafeImageUrl(profile.image_url)) {
    const img = document.createElement("img");
    img.src = profile.image_url;
    img.alt = profile.name;
    img.addEventListener("error", () => {
      img.replaceWith(createAvatarFallback(profile.name));
    });
    card.append(img);
  } else {
    card.append(createAvatarFallback(profile.name));
  }

  const heading = document.createElement("h2");
  heading.textContent = profile.name;

  const bioText = document.createElement("p");
  bioText.textContent = profile.bio;

  card.append(heading, bioText);
  return card;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();

  submitButton.disabled = true;
  try {
    let imageUrl = document.getElementById("image_url").value;

    if (imageMode === "upload") {
      if (selectedFile) {
        const uploadResult = await uploadSelectedImage(selectedFile);
        if (!uploadResult.ok) {
          showErrors({ image_url: uploadResult.error });
          return;
        }
        imageUrl = uploadResult.image_url;
      } else {
        imageUrl = "";
      }
    }

    const body = {
      name: document.getElementById("name").value,
      bio: document.getElementById("bio").value,
      image_url: imageUrl,
    };

    const result = await api("POST", "/profile", body);
    if (result.ok && result.data) {
      cardArea.replaceChildren(buildCard(result.data));
      message.textContent = "Profile card created.";
      message.className = "ok";
    } else if (result.status === 400 && result.data && result.data.errors) {
      showErrors(result.data.errors);
    } else {
      message.textContent = errorText(result.data);
      message.className = "error";
    }
  } finally {
    submitButton.disabled = false;
  }
});
