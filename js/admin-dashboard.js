const API_BASE = "/api";
const sectionEditors = {
  about: { label: "About Me", fields: [["bio", "Biography", "textarea", true, 5000]] },
  skills: {
    label: "Skills", entry: "skill", fields: [
      ["name", "Skill name", "text", true, 80],
      ["category", "Category", "select", true],
      ["level", "Proficiency", "text", true, 60],
      ["example", "Example of how you used it", "textarea", false, 500],
      ["url", "Project or example URL", "url", false, 2048]
    ]
  },
  journey: {
    label: "My Journey", entry: "milestone", fields: [
      ["period", "Date or period", "text", true, 80],
      ["detail", "Milestone", "textarea", true, 1000]
    ]
  },
  contact: {
    label: "Contact", fields: [
      ["phone", "Public phone number", "tel", false, 50],
      ["location", "Public location", "text", false, 150],
      ["email", "Public email address", "email", false, 254],
      ["linkedin", "LinkedIn URL", "url", false, 2048],
      ["github", "GitHub URL", "url", false, 2048]
    ]
  },
  resume: { label: "Resume" }
};
const skillCategories = {
  languages: "Programming Languages", libraries: "Libraries / ML",
  databases: "Databases", tools: "Tools / Platforms"
};
const contentConfig = {
  profile: {
    singular: "Profile",
    plural: "Profile",
    endpoint: `${API_BASE}/content/profile`,
    emptyText: "Update your profile photo here.",
    hasImage: true
  },
  project: {
    singular: "Project",
    plural: "Projects",
    endpoint: `${API_BASE}/projects`,
    emptyText: "Use the form to add dynamic portfolio projects.",
    hasYear: true
  },
  hackathon: {
    singular: "Hackathon",
    plural: "Hackathons",
    endpoint: `${API_BASE}/content/hackathon`,
    emptyText: "Use the form to add hackathon highlights."
  },
  activity: {
    singular: "Activity",
    plural: "Activities",
    endpoint: `${API_BASE}/content/activity`,
    emptyText: "Use the form to add technical activities."
  },
  "work-experience": {
    singular: "Work Experience",
    plural: "Work Experiences",
    endpoint: `${API_BASE}/content/work-experience`,
    emptyText: "Use the form to add work experience highlights."
  }
};

let currentContentType = "profile";
let currentEditId = null;
let currentEditImage = "";
let croppedImageDataUrl = null;
let cropper = null;
let currentItems = [];
let loadRequest = 0;
let savingSection = false;

document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  applyContentType("profile");

  if (localStorage.getItem("token")) {
    verifyToken();
  } else {
    showLoginModal();
  }

  // Initialize the futuristic background animation for the admin page
  const neuralContainer = document.getElementById("neural-network-container");
  if (neuralContainer && typeof initFuturisticBackground === "function") {
    initFuturisticBackground(neuralContainer);
  }
});

function setupEventListeners() {
  document.getElementById("loginForm")?.addEventListener("submit", handleLogin);
  document.getElementById("cancelLogin")?.addEventListener("click", () => {
    hideLoginModal();
    window.location.href = "index.html";
  });
  document.getElementById("logoutBtn")?.addEventListener("click", handleLogout);
  document.getElementById("contentForm")?.addEventListener("submit", handleContentFormSubmit);
  document.getElementById("resetContentForm")?.addEventListener("click", () => {
    resetContentForm();
    if (sectionEditors[currentContentType] || currentContentType === "profile") loadContentItems();
  });

  document.getElementById("contentType")?.addEventListener("change", (event) => {
    applyContentType(event.target.value);
  });

  document.getElementById("contentImage")?.addEventListener("change", handleImageFileSelect);
  document.getElementById("cropImageBtn")?.addEventListener("click", handleCrop);
  document.getElementById("cancelCropBtn")?.addEventListener("click", cancelCrop);
}

function handleImageFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  if (currentContentType === "profile") {
    const reader = new FileReader();
    reader.onload = (e) => {
      openCropperModal(e.target.result);
    };
    reader.readAsDataURL(file);
  } else {
    // For projects, bypass the cropper and use the image directly
    const reader = new FileReader();
    reader.onload = (e) => {
      croppedImageDataUrl = e.target.result;
      updateImagePreview(croppedImageDataUrl);
    };
    reader.readAsDataURL(file);
  }
}

function showLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) {
    modal.style.display = "block";
  }
}

function hideLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) {
    modal.style.display = "none";
  }
}

function getAuthHeaders() {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchAdmin(url, options = {}) {
  const headers = {
    ...(options.headers || {}),
    ...getAuthHeaders()
  };

  return fetch(url, { ...options, headers });
}

async function readSectionResponse(response) {
  if (!response.headers.get("content-type")?.includes("application/json")) {
    if (response.status === 404) {
      throw new Error("The section API is unavailable. Restart the portfolio backend, then refresh this page.");
    }
    throw new Error(`The backend returned an unexpected response (HTTP ${response.status}).`);
  }
  return response.json();
}

async function verifyToken() {
  try {
    const response = await fetchAdmin(`${API_BASE}/auth/session`);
    if (response.status === 404) {
      document.getElementById("contentStatus").textContent =
        "Restart the portfolio backend, then refresh this page.";
      return;
    }
    if (!response.ok) {
      throw new Error("Token invalid");
    }
    hideLoginModal();
  } catch (error) {
    console.error("Token verification failed:", error);
    localStorage.removeItem("token");
    showLoginModal();
  }
}

async function handleLogin(event) {
  event.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value.trim();
  const errorEl = document.getElementById("loginError");
  errorEl.textContent = "";

  if (!username || !password) {
    errorEl.textContent = "Please enter both username and password.";
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();

    if (!response.ok || !data.token) {
      errorEl.textContent = data.message || "Login failed. Please check your credentials.";
      return;
    }

    localStorage.setItem("token", data.token);
    hideLoginModal();
    loadContentItems();
    alert("Login successful!");
  } catch (error) {
    console.error("Login error:", error);
    errorEl.textContent = "Login failed. Please try again.";
  }
}

function handleLogout() {
  localStorage.removeItem("token");
  window.location.href = "index.html";
}

function applyContentType(type) {
  if (!contentConfig[type] && !sectionEditors[type]) {
    return;
  }

  currentContentType = type;
  document.getElementById("contentType").value = type;

  resetContentForm();
  updateFormMode();
  loadContentItems();
}

function updateFormMode() {
  const sectionMode = Boolean(sectionEditors[currentContentType]);
  const standardFields = document.getElementById("standardContentFields");
  standardFields.hidden = sectionMode;
  standardFields.disabled = sectionMode;
  document.getElementById("sectionEditor").hidden = !sectionMode;
  document.getElementById("contentList").style.display =
    sectionMode || currentContentType === "profile" ? "none" : "block";
  document.querySelector("#contentForm button[type='submit']").disabled = sectionMode;
  if (sectionMode) return;

  const isProject = currentContentType === "project";
  const isProfile = currentContentType === "profile";
  const isWorkExperience = currentContentType === "work-experience";

  const titleLabel = document.querySelector("label[for='contentTitle']");
  const titleInput = document.getElementById("contentTitle");
  const descriptionField = document.getElementById("contentDescription")?.closest(".form-field");
  const descriptionInput = document.getElementById("contentDescription");
  const projectFields = document.getElementById("projectFields");
  const imageFieldWrapper = document.getElementById("contentOrderField"); // This div wraps the image uploader
  const workExperienceFields = document.getElementById("workExperienceFields");
  const orderField = document.getElementById("sortOrderField");
  const imagePreview = document.getElementById("imagePreview");

  // Adjust image preview style based on content type
  if (imagePreview) {
    imagePreview.style.borderRadius = isProfile ? "50%" : "8px";
  }

  // --- Default States (Hide everything complex) ---
  projectFields.style.display = "none";
  imageFieldWrapper.style.display = "none";
  workExperienceFields.style.display = "none";
  orderField.style.display = "none";
  descriptionField.style.display = "block";

  // --- Configure based on type ---
  titleLabel.textContent = isProfile ? "Profile Name" : "Title";
  titleInput.placeholder = isProfile ? "Your Name" : "Item title";
  titleInput.required = !isProfile; // Profile name can be optional, has a default
  descriptionInput.required = !isProfile;
  descriptionInput.disabled = isProfile;

  if (isProfile) {
    descriptionField.style.display = "none";
    imageFieldWrapper.style.display = "block";
  } else if (isProject) {
    projectFields.style.display = "block";
    imageFieldWrapper.style.display = "block";
  } else if (isWorkExperience) {
    workExperienceFields.style.display = "block";
    orderField.style.display = "block";
  } else { // For hackathon, activity
    orderField.style.display = "block";
  }
  updateImagePreview(""); // Clear preview on mode change
}

function resetContentForm() {
  const editor = sectionEditors[currentContentType];
  const config = contentConfig[currentContentType];
  const form = document.getElementById("contentForm");

  form?.reset();
  document.getElementById("contentType").value = currentContentType;
  const sectionEditor = document.getElementById("sectionEditor");
  sectionEditor.onchange = null;
  sectionEditor.replaceChildren();
  document.getElementById("contentStatus").textContent = "";
  if (editor) {
    document.getElementById("contentFormTitle").textContent = editor.label;
    document.querySelector("#contentForm button[type='submit']").textContent =
      currentContentType === "resume" ? "Upload Resume" : `Save ${editor.label}`;
    updateFormMode();
    return;
  }
  document.getElementById("contentFormTitle").textContent = `Add ${config.singular}`;
  document.querySelector("#contentForm button[type='submit']").textContent = `Save ${config.singular}`;

  currentEditId = null;
  currentEditImage = "";
  updateFormMode();
  croppedImageDataUrl = null;
  updateImagePreview("");
}

async function loadContentItems() {
  const request = ++loadRequest;
  const type = currentContentType;
  if (sectionEditors[type]) {
    return loadSectionEditor(type, request);
  }
  const config = contentConfig[currentContentType];
  const container = document.getElementById("adminContentCards");
  const title = document.getElementById("contentListTitle");

  if (!container) {
    return;
  }

  if (title) {
    title.textContent = config.plural;
  }

  try {
    const response = await fetch(config.endpoint, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load content.");
    const items = await response.json();
    if (request !== loadRequest) return;
    currentItems = items;

    container.innerHTML = "";
    if (type === "profile") {
      prepareContentForm(items[0] || { id: null, title: "T Srivatsankith", description: "" });
      return;
    }

    if (!currentItems.length) {
      container.innerHTML = `
        <div class="project-card">
          <h4>No ${config.plural.toLowerCase()} available</h4>
          <p>${config.emptyText}</p>
        </div>
      `;
      return;
    }

    currentItems.forEach((item) => {
      container.innerHTML += createCardMarkup(item, config);
    });

    container.querySelectorAll("[data-action='edit']").forEach((button) => {
      button.addEventListener("click", () => {
        const item = currentItems.find((entry) => String(entry.id) === String(button.dataset.id));
        if (item) {
          prepareContentForm(item);
        }
      });
    });

    container.querySelectorAll("[data-action='delete']").forEach((button) => {
      button.addEventListener("click", () => deleteContentItem(button.dataset.id));
    });
  } catch (error) {
    if (request !== loadRequest) return;
    console.error("Content load failed:", error);
    container.innerHTML = "<div class='project-card'><h4>Error loading content</h4></div>";
    if (type === "profile") document.getElementById("contentStatus").textContent = error.message;
  }
}

function createCardMarkup(item, config) {
  const projectMeta = currentContentType === "project"
    ? `
      ${item.category ? `<span>Category: ${item.category}</span>` : ""}
      ${item.year ? `<span>${item.year}</span>` : ""}
      ${item.featured ? `<span>Featured</span>` : ""}
    `
    : `
      <span>${config.singular}</span>
      <span>Order ${item.sort_order || 0}</span>
      ${item.github ? "<span>GitHub available</span>" : ""}
    `;

  return `
    <div class="project-card">
      <div>
        <h4>${escapeHtml(item.title || "")}</h4>
        <div class="project-meta">${projectMeta}</div>
        <p>${escapeHtml(item.description || "")}</p>
      </div>
      <div class="project-actions">
        <button type="button" class="btn secondary" data-action="edit" data-id="${item.id}">Edit</button>
        <button type="button" class="btn secondary" data-action="delete" data-id="${item.id}">Delete</button>
      </div>
    </div>
  `;
}

function prepareContentForm(item) {
  const config = contentConfig[currentContentType];
  
  if (currentContentType === "profile") {
    currentEditId = item.id; // Can be null for creation
    currentEditImage = item.description || ""; // Image URL is in description
  } else {
    currentEditId = item.id;
    currentEditImage = item.image || "";
  }

  document.getElementById("contentTitle").value = item.title || "";
  document.getElementById("contentDescription").value = item.description || "";
  document.getElementById("contentCategory").value = item.category || "";
  document.getElementById("contentYear").value = item.year || "";
  document.getElementById("contentTechStack").value = (item.techStack || []).join(", ");
  document.getElementById("contentMetrics").value = (item.metrics || []).join(", ");
  const github = (item.githubUrl || item.github || "").trim();
  document.getElementById("contentGithubUrl").value =
    /^(?:www\.)?github\.com\//i.test(github) ? `https://${github}` : github;
  document.getElementById("contentLiveUrl").value = item.liveUrl || "";
  document.getElementById("videoUrl").value = item.videoUrl || "";
  document.getElementById("contentFeatured").checked = item.featured || false;
  document.getElementById("contentImage").value = "";
  updateImagePreview(currentEditImage);
  document.getElementById("contentSkills").value = (item.skills || []).join(", ");
  document.getElementById("contentCertificateUrl").value = item.certificateUrl || "";
  document.getElementById("contentOrder").value = item.sort_order || "";
  document.getElementById("contentFormTitle").textContent = `Edit ${config.singular}`;
  document.querySelector("#contentForm button[type='submit']").textContent = `Update ${config.singular}`;

  document.getElementById("contentForm").scrollIntoView({ behavior: "smooth" });
}

async function handleContentFormSubmit(event) {
  event.preventDefault();
  if (sectionEditors[currentContentType]) return saveSectionEditor(currentContentType);

  const title = document.getElementById("contentTitle").value.trim();
  const description = document.getElementById("contentDescription").value.trim();
  const isProfile = currentContentType === "profile";

  if (!isProfile && (!title || !description)) {
      alert("Title and description are required.");
      return;
  }

  try {
    let payload;
    if (isProfile) {
      payload = await buildProfilePayload(title);
    } else if (currentContentType === "project") {
      payload = await buildProjectPayload(title, description);
    } else {
      payload = buildSectionPayload(title, description);
    }

    const config = contentConfig[currentContentType];
    
    // For profile, always use the POST endpoint which handles upsert (create or update).
    // For other types, use PUT for updates and POST for creation.
    const isUpdate = !isProfile && currentEditId;
    const url = isUpdate ? `${config.endpoint}/${currentEditId}` : config.endpoint;
    const method = isUpdate ? "PUT" : "POST";

    const response = await fetchAdmin(url, {
      method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      // Use the detailed error from the backend, or a fallback.
      throw new Error(result.message || "Operation failed. The server returned an error.");
      return;
    }

    alert(result.message || `${config.singular} ${currentEditId ? "updated" : "added"} successfully!`);
    resetContentForm();
    loadContentItems();
  } catch (error) {
    console.error("Content form submission failed:", error);
    alert(error.message); // Display the detailed error message to the user.
  }
}

async function buildProfilePayload(title) {
  let imageUrl = currentEditImage;

  if (croppedImageDataUrl) {
    imageUrl = croppedImageDataUrl;
  }

  return {
    title: title || "T Srivatsankith", // Default title
    description: imageUrl, // The image URL is the description
  };
}

async function buildProjectPayload(title, description) {
  let image = currentEditId ? currentEditImage : "";

  if (croppedImageDataUrl) {
    image = croppedImageDataUrl;
  }

  const toArray = (str) => str.split(',').map(s => s.trim()).filter(Boolean);

  return {
    title,
    description,
    category: document.getElementById("contentCategory").value.trim(),
    year: Number(document.getElementById("contentYear").value) || null,
    techStack: toArray(document.getElementById("contentTechStack").value),
    metrics: toArray(document.getElementById("contentMetrics").value),
    githubUrl: document.getElementById("contentGithubUrl").value.trim(),
    liveUrl: document.getElementById("contentLiveUrl").value.trim(),
    videoUrl: document.getElementById("videoUrl")?.value.trim() || "", // This field was missing
    featured: document.getElementById("contentFeatured").checked,
    image
  };
}

function buildSectionPayload(title, description) {
  // Profile is handled separately, so this is for other content types
  if (currentContentType === "profile") {
    return {};
  }

  const payload = {
    title,
    description,
    sort_order: document.getElementById("contentOrder").value.trim()
  };
  
  if (currentContentType === "work-experience") {
    const skills = document.getElementById("contentSkills").value.trim();
    payload.skills = skills.split(',').map(s => s.trim()).filter(Boolean);
    payload.certificateUrl = document.getElementById("contentCertificateUrl").value.trim();
  }
  return payload;
}

async function loadSectionEditor(type, request) {
  const editor = document.getElementById("sectionEditor");
  const status = document.getElementById("contentStatus");
  const submit = document.querySelector("#contentForm button[type='submit']");
  const config = sectionEditors[type];
  submit.disabled = true;
  try {
    if (type === "resume") {
      const field = createSectionField(["pdf", "Resume PDF (up to 5 MB)", "file", true]);
      field.querySelector("input").accept = "application/pdf,.pdf";
      const link = document.createElement("a");
      link.href = `${API_BASE}/sections/resume`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "View current resume";
      editor.replaceChildren(field, link);
    } else {
      const response = await fetch(`${API_BASE}/sections`, { cache: "no-store" });
      const sections = await readSectionResponse(response);
      if (!response.ok) throw new Error(sections.message || "Unable to load the section.");
      const data = sections[type];
      if (request !== loadRequest) return;
      if (type === "skills") {
        renderSkillEditor(editor, config, data);
      } else if (config.entry) {
        const rows = document.createElement("div");
        for (const item of data) rows.append(createSectionRow(config, item));
        const add = document.createElement("button");
        add.type = "button";
        add.className = "btn secondary";
        add.textContent = `Add ${config.entry}`;
        add.addEventListener("click", () => {
          const row = createSectionRow(config);
          rows.append(row);
          row.querySelector("input")?.focus();
        });
        editor.replaceChildren(rows, add);
      } else {
        editor.replaceChildren(...config.fields.map((field) => createSectionField(field, data[field[0]])));
      }
    }
    submit.disabled = savingSection;
  } catch (error) {
    if (request === loadRequest) status.textContent = error.message;
  }
}

function renderSkillEditor(editor, config, skills) {
  const groups = Object.entries(skillCategories).map(([category, title]) => {
    const group = document.createElement("section");
    group.className = "skill-editor-group";
    const heading = document.createElement("h4");
    heading.textContent = title;
    const rows = document.createElement("div");
    for (const skill of skills.filter((item) => item.category === category)) {
      rows.append(createSectionRow(config, skill));
    }
    const add = document.createElement("button");
    add.type = "button";
    add.className = "btn secondary";
    add.textContent = "Add skill";
    add.setAttribute("aria-label", `Add skill to ${title}`);
    add.addEventListener("click", () => {
      const row = createSectionRow(config, { category });
      rows.append(row);
      row.querySelector("input").focus();
    });
    group.append(heading, rows, add);
    return [category, { group, rows }];
  });
  const byCategory = new Map(groups);
  editor.onchange = (event) => {
    if (event.target.name !== "category") return;
    const row = event.target.closest(".section-editor-row");
    byCategory.get(event.target.value)?.rows.append(row);
    event.target.focus();
  };
  editor.replaceChildren(...groups.map(([, { group }]) => group));
}

function createSectionRow(config, item = {}) {
  const row = document.createElement("fieldset");
  row.className = "section-editor-row";
  const legend = document.createElement("legend");
  legend.textContent = item.name || item.period || (config.entry === "skill" ? "New skill" : "New milestone");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "btn secondary";
  remove.textContent = `Remove ${config.entry}`;
  remove.addEventListener("click", () => row.remove());
  row.append(legend, ...config.fields.map((field) => createSectionField(field, item[field[0]])), remove);
  return row;
}

function createSectionField([key, title, type, required, maxLength], value = "") {
  const label = document.createElement("label");
  label.className = "form-field";
  label.textContent = title;
  const control = document.createElement(["select", "textarea"].includes(type) ? type : "input");
  control.name = key;
  control.required = Boolean(required);
  if (type === "select") {
    for (const [id, name] of Object.entries(skillCategories)) control.add(new Option(name, id));
    control.value = value || "languages";
  } else {
    if (type === "textarea") control.rows = 3;
    else control.type = type;
    if (maxLength) control.maxLength = maxLength;
    if (type !== "file") control.value = value;
  }
  label.append(control);
  return label;
}

async function saveSectionEditor(type) {
  if (savingSection) return;
  const editor = document.getElementById("sectionEditor");
  const status = document.getElementById("contentStatus");
  const submit = document.querySelector("#contentForm button[type='submit']");
  const read = (root) => Object.fromEntries(
    [...root.querySelectorAll("[name]")].map((field) => [field.name, field.value])
  );
  let body;
  let contentType;
  if (type === "resume") {
    body = editor.querySelector("input").files[0];
    if (!body || body.size > 5 * 1024 * 1024) {
      status.textContent = "Choose a PDF no larger than 5 MB.";
      return;
    }
    contentType = "application/pdf";
  } else {
    const config = sectionEditors[type];
    body = JSON.stringify(config.entry
      ? [...editor.querySelectorAll(".section-editor-row")].map(read)
      : read(editor));
    contentType = "application/json";
  }
  savingSection = true;
  submit.disabled = true;
  document.getElementById("contentType").disabled = true;
  document.getElementById("resetContentForm").disabled = true;
  status.textContent = "Saving…";
  try {
    const response = await fetchAdmin(`${API_BASE}/sections/${type}`, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body
    });
    const result = await readSectionResponse(response);
    if (response.status === 401) showLoginModal();
    if (!response.ok) throw new Error(result.message || "Unable to save the section.");
    if (type === "resume") editor.querySelector("input").value = "";
    status.textContent = result.message;
  } catch (error) {
    status.textContent = error.message;
  } finally {
    savingSection = false;
    submit.disabled = false;
    document.getElementById("contentType").disabled = false;
    document.getElementById("resetContentForm").disabled = false;
  }
}

async function deleteContentItem(id) {
  const config = contentConfig[currentContentType];
  if (!confirm(`Delete this ${config.singular.toLowerCase()}?`)) {
    return;
  }

  try {
    const response = await fetchAdmin(`${config.endpoint}/${id}`, {
      method: "DELETE"
    });
    const result = await response.json();

    if (!response.ok) {
      alert(result.message || "Delete failed.");
      return;
    }

    alert(result.message || `${config.singular} deleted.`);
    loadContentItems();
  } catch (error) {
    console.error("Delete failed:", error);
    alert("Delete failed. Please try again.");
  }
}

function updateImagePreview(url) {
  const preview = document.getElementById("imagePreview");
  if (!preview) return;

  preview.style.backgroundImage = url ? `url('${url}')` : "none";
}

function openCropperModal(imageSrc) {
  const modal = document.getElementById("cropperModal");
  const image = document.getElementById("imageToCrop");
  if (!modal || !image) return;

  image.src = imageSrc;
  modal.style.display = "block";

  if (cropper) {
    cropper.destroy();
  }

  cropper = new Cropper(image, {
    aspectRatio: 1,
    viewMode: 1,
    background: false,
    autoCropArea: 0.8,
  });
}

function handleCrop() {
  if (!cropper) return;

  cropper.getCroppedCanvas({ width: 512, height: 512 }).toBlob((blob) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      croppedImageDataUrl = reader.result; // This is the Base64 data URL
      updateImagePreview(croppedImageDataUrl);
      closeCropperModal();
    };
    reader.readAsDataURL(blob);
  }, "image/png");
}

function cancelCrop() {
  document.getElementById("contentImage").value = ""; // Reset file input
  closeCropperModal();
}

function closeCropperModal() {
  document.getElementById("cropperModal").style.display = "none";
  if (cropper) cropper.destroy();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
