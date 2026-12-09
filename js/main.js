const body = document.body;
const navToggle = document.querySelector(".nav-toggle");
const navMenu = document.getElementById("nav-menu");
const navLinks = document.querySelectorAll('nav a[href^="#"]');

const miniBtn = document.getElementById("mini-chitti-btn");
const miniPanel = document.getElementById("mini-chitti-panel");
const miniInput = document.getElementById("mini-chatbox");
const miniMic = document.getElementById("mini-mic");
const miniSend = document.getElementById("mini-send");
const miniChat = document.getElementById("mini-chat-status");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const recognition = SpeechRecognition ? new SpeechRecognition() : null;
const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
let isListening = false;
let pendingSpeech = "";
let lastTopic = "about";

const API_BASE = "/api";

function setMenuState(isOpen) {
  body.classList.toggle("menu-open", isOpen);
  navToggle?.setAttribute("aria-expanded", String(isOpen));
}

navToggle?.addEventListener("click", () => {
  const isOpen = !body.classList.contains("menu-open");
  setMenuState(isOpen);
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    if (window.innerWidth <= 900) {
      setMenuState(false);
    }
  });
});

const skillTabs = [...document.querySelectorAll(".skill-tab")];
skillTabs.forEach((tab, index) => {
  const panel = document.querySelector(`[data-skill-panel="${tab.dataset.skillTab}"]`);
  tab.id = `skill-tab-${tab.dataset.skillTab}`;
  tab.tabIndex = index === 0 ? 0 : -1;
  if (panel) {
    panel.id = `skill-panel-${tab.dataset.skillTab}`;
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
    tab.setAttribute("aria-controls", panel.id);
  }

  tab.addEventListener("click", () => {
    const target = tab.dataset.skillTab;

    skillTabs.forEach((item) => {
      const isActive = item === tab;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
      item.tabIndex = isActive ? 0 : -1;
    });

    document.querySelectorAll(".skill-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.skillPanel === target);
    });
  });
  tab.addEventListener("keydown", (event) => {
    const last = skillTabs.length - 1;
    const destination = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last
    }[event.key];
    if (destination === undefined) return;
    event.preventDefault();
    skillTabs[destination].focus();
    skillTabs[destination].click();
  });
});

document.querySelectorAll(".project-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.projectTab;

    document.querySelectorAll(".project-tab").forEach((item) => {
      const isActive = item === tab;
      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", String(isActive));
    });

    document.querySelectorAll(".project-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.projectPanel === target);
    });
  });
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 900 && body.classList.contains("menu-open")) {
    setMenuState(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    setMenuState(false);
    closeResumeModal();
  }
});

function addUser(text) {
  if (!miniChat) {
    return;
  }

  const bubble = document.createElement("div");
  bubble.className = "mini-bubble user";
  bubble.innerText = text;
  miniChat.appendChild(bubble);
  autoScroll();
}

function addBotMessage(text, options = {}) {
  if (!miniChat) {
    return;
  }

  const { speak = false, spokenText = text } = options;
  const bubble = document.createElement("div");
  bubble.className = "mini-bubble bot";
  bubble.innerText = text;
  miniChat.appendChild(bubble);
  autoScroll();

  if (speak) {
    speakBot(spokenText);
  }
}

function autoScroll() {
  if (!miniChat) {
    return;
  }

  miniChat.scrollTop = miniChat.scrollHeight;
}

function speakBot(text) {
  if (!synth || !text) {
    return;
  }

  if (isListening) {
    pendingSpeech = text;
    return;
  }

  synth.cancel();
  pendingSpeech = "";

  const spokenText = text
    .replace(/\bCHITTI\b/gi, "Chittee")
    .replace(/\bAI\/ML\b/gi, "A I and M L")
    .replace(/\bAI\b/g, "A I")
    .replace(/\bML\b/g, "M L");

  const utterance = new SpeechSynthesisUtterance(spokenText);
  utterance.rate = 0.94;
  utterance.pitch = 1;
  utterance.volume = 1;

  const preferredVoice = synth.getVoices().find((voice) =>
    /en/i.test(voice.lang) && /aria|samantha|google us english|zira|jenny/i.test(voice.name)
  ) || synth.getVoices().find((voice) => /en/i.test(voice.lang));

  if (preferredVoice) {
    utterance.voice = preferredVoice;
  }

  try {
    synth.speak(utterance);
  } catch (error) {
    console.warn("Speech synthesis failed:", error);
  }
}

function setMiniPanelState(isOpen) {
  if (!miniPanel) {
    return;
  }

  miniPanel.style.display = isOpen ? "flex" : "none";

  if (isOpen && miniChat.children.length === 0) {
    addBotMessage(
      "Hi, I'm CHITTI. Ask me anything about Srivatsankith like his background, skills, projects, education, contact details, or internship interests.",
      { speak: false }
    );
  }

  if (isOpen) {
    miniInput.focus();
  }
}

function toggleMiniPanel() {
  const isOpen = miniPanel?.style.display === "flex";
  setMiniPanelState(!isOpen);
}

const sectionMap = {
  home: "#home",
  about: "#about",
  skills: "#skills",
  projects: "#projects",
  hackathons: "#hackathons",
  "work-experience": "#work-experience",
  activities: "#activities",
  experience: "#experience",
  journey: "#experience",
  contact: "#contact",
  admin: "#admin"
};

const externalLinks = {
  github: "https://github.com/Srivatsankith",
  linkedin: "https://www.linkedin.com/in/srivatsankith/",
  resume: "/api/sections/resume"
};

const topicAliases = {
  home: ["home", "start", "top", "main page"],
  about: ["about", "background", "who is", "introduce", "yourself", "his profile"],
  skills: ["skill", "skills", "tech stack", "technologies", "tools", "languages"],
  projects: ["project", "projects", "work", "portfolio", "built", "build"],
  hackathons: ["hackathon", "hackathons", "coding challenge", "sprint", "prototype"],
  "work-experience": ["internship", "internships", "training", "work experience", "opportunity", "experience"],
  activities: ["activity", "activities", "participation", "community", "learning"],
  experience: ["journey", "experience", "education", "study", "studies", "college", "school", "cgpa"],
  contact: ["contact", "email", "phone", "reach", "connect", "location", "resume", "linkedin", "github"]
};

const conversationEntries = [
  {
    id: "chitti-self",
    section: null,
    phrases: [
      "who are you",
      "what are you",
      "who created you",
      "who made you",
      "who built you",
      "tell me about yourself",
      "introduce yourself",
      "who is chitti",
      "what is chitti"
    ],
    keywords: ["who", "what", "yourself", "chitti", "created", "made", "built"],
    response:
      "I am CHITTI, the portfolio assistant for Srivatsankith. I was created by Srivatsankith, and I can answer questions about his background, skills, projects, education, internship interests, and contact details, and I can also guide you to the right section.",
    spokenText:
      "I am Chittee, the portfolio assistant for Srivatsankith. I was created by Srivatsankith, and I can answer questions about his background, skills, projects, education, internship interests, and contact details, and I can also guide you to the right section."
  },
  {
    id: "intro",
    section: "about",
    phrases: [
      "who is ankith",
      "who is srivatsankith",
      "tell me about ankith",
      "tell me about srivatsankith",
      "introduce ankith",
      "introduce srivatsankith",
      "about ankith",
      "about srivatsankith",
      "who is he"
    ],
    keywords: ["who", "about", "introduce", "ankith", "srivatsankith"],
    response:
      "Srivatsankith is a fourth-year B.Tech student in Information Science and Engineering at M S Ramaiah University of Applied Sciences, Bengaluru. He focuses on AI, Machine Learning, and building practical intelligent systems through hands-on projects.",
    spokenText:
      "Srivatsankith is a fourth year B Tech student in Information Science and Engineering at M S Ramaiah University of Applied Sciences, Bengaluru. He focuses on artificial intelligence, machine learning, and building practical intelligent systems through hands on projects."
  },
  {
    id: "education",
    section: "experience",
    phrases: [
      "where does he study",
      "where do you study",
      "which college",
      "what college",
      "what university",
      "educational background",
      "tell me about his education"
    ],
    keywords: ["college", "university", "study", "education", "student", "btech", "ise"],
    response:
      "He is pursuing B.Tech in Information Science and Engineering at M S Ramaiah University of Applied Sciences in Bengaluru. Before that, he completed ICSE at New Baldwin International School with 95% and PUC at Whitefield Global PU College with 80%.",
    spokenText:
      "He is pursuing B Tech in Information Science and Engineering at M S Ramaiah University of Applied Sciences in Bengaluru. Before that, he completed I C S E at New Baldwin International School with ninety five percent and P U C at Whitefield Global P U College with eighty percent."
  },
  {
    id: "cgpa",
    section: "experience",
    phrases: ["what is his cgpa", "cgpa", "gpa", "grade point"],
    keywords: ["cgpa", "gpa", "grade"],
    response: "His current CGPA is 8.25.",
    spokenText: "His current C G P A is eight point two five."
  },
  {
    id: "skills",
    section: "skills",
    phrases: [
      "what are his skills",
      "what skills do you have",
      "tell me about his skills",
      "what technologies does he know",
      "what is his tech stack"
    ],
    keywords: ["skills", "skill", "tech", "stack", "tools", "languages", "know"],
    response:
      "His skills include Python, Java, C, JavaScript, Machine Learning, TensorFlow, Scikit-learn, Flask, Git, GitHub, OpenCV, and Generative AI. He also works across web development and practical AI system building.",
    spokenText:
      "His skills include Python, Java, C, JavaScript, machine learning, TensorFlow, Scikit learn, Flask, Git, GitHub, Open C V, and generative A I. He also works across web development and practical A I system building."
  },
  {
    id: "interests",
    section: "about",
    phrases: [
      "what are his interests",
      "what is he interested in",
      "what do you like working on",
      "what domains does he like",
      "areas of interest"
    ],
    keywords: ["interest", "interested", "like", "passion", "domains", "focus", "areas"],
    response:
      "He is especially interested in Machine Learning, Generative AI, computer vision, and building end-to-end intelligent applications that solve real-world problems.",
    spokenText:
      "He is especially interested in machine learning, generative A I, computer vision, and building end to end intelligent applications that solve real world problems."
  },
  {
    id: "projects-overview",
    section: "projects",
    phrases: [
      "what projects has he built",
      "tell me about his projects",
      "show projects",
      "what has he worked on",
      "what did he build"
    ],
    keywords: ["projects", "project", "built", "work", "portfolio"],
    response:
      "He has built MedGraphX, CHITTI Voice Assistant AI, a Facial Recognition System, and a Real Time Hand Gesture Recognition project. Most of his work combines AI, computer vision, or intelligent user interaction.",
    spokenText:
      "He has built MedGraph X, Chittee Voice Assistant A I, a facial recognition system, and a real time hand gesture recognition project. Most of his work combines A I, computer vision, or intelligent user interaction."
  },
  {
    id: "medgraphx",
    section: "projects",
    phrases: [
      "medgraphx",
      "medical assistant project",
      "healthcare project",
      "medical ai project",
      "tell me about medgraphx",
      "what is medgraphx",
      "what does medgraphx do"
    ],
    keywords: ["medgraphx", "medical", "healthcare", "assistant", "health"],
    response:
      "MedGraphX is an AI-powered medical assistant platform designed to help users understand health conditions, visualize medical insights, and interact with a more intelligent healthcare support experience.",
    spokenText:
      "MedGraph X is an A I powered medical assistant platform designed to help users understand health conditions, visualize medical insights, and interact with a more intelligent healthcare support experience."
  },
  {
    id: "chitti-project",
    section: "projects",
    phrases: [
      "chitti",
      "voice assistant project",
      "gemini project",
      "personal ai assistant",
      "tell me about chitti project",
      "what is chitti project",
      "what does chitti do"
    ],
    keywords: ["chitti", "voice", "assistant", "gemini", "speech"],
    response:
      "CHITTI is his personal AI voice assistant built with Python and the Google Gemini API. It includes speech recognition and text-to-speech features for a conversational assistant experience.",
    spokenText:
      "Chittee is his personal A I voice assistant built with Python and the Google Gemini A P I. It includes speech recognition and text to speech features for a conversational assistant experience."
  },
  {
    id: "facial-recognition",
    section: "projects",
    phrases: [
      "facial recognition",
      "face recognition project",
      "opencv face project",
      "tell me about facial recognition project",
      "what is facial recognition project",
      "what does facial recognition project do"
    ],
    keywords: ["facial", "face", "recognition", "opencv"],
    response:
      "His Facial Recognition System is a real-time computer vision project built using OpenCV for identifying faces in live input.",
    spokenText:
      "His facial recognition system is a real time computer vision project built using Open C V for identifying faces in live input."
  },
  {
    id: "hand-gesture",
    section: "projects",
    phrases: [
      "hand gesture",
      "gesture recognition",
      "hand tracking project",
      "tell me about hand gesture project",
      "what is hand gesture project",
      "what does hand gesture recognition do"
    ],
    keywords: ["hand", "gesture", "recognition", "tracking"],
    response:
      "He also built a Real Time Hand Gesture Recognition system using OpenCV and computer vision techniques.",
    spokenText:
      "He also built a real time hand gesture recognition system using Open C V and computer vision techniques."
  },
  {
    id: "internship",
    section: "work-experience",
    phrases: [
      "is he looking for internship",
      "is he open to internship",
      "internship status",
      "looking for opportunities",
      "is he available for internship",
      "internships",
      "show internships"
    ],
    keywords: ["internship", "opportunity", "opportunities", "available", "seeking"],
    response:
      "Yes. He is actively seeking AI and Machine Learning internship opportunities. His internship focus includes machine learning, computer vision, Generative AI, Flask, OpenCV, and practical intelligent web applications.",
    spokenText:
      "Yes. He is actively seeking artificial intelligence and machine learning internship opportunities. His internship focus includes machine learning, computer vision, generative A I, Flask, Open C V, and practical intelligent web applications."
  },
  {
    id: "hackathons",
    section: "hackathons",
    phrases: [
      "hackathon",
      "hackathons",
      "tell me about his hackathons",
      "has he done hackathons",
      "coding challenge",
      "prototype building"
    ],
    keywords: ["hackathon", "hackathons", "challenge", "prototype", "sprint", "collaboration"],
    response:
      "He enjoys hackathons and coding sprints because they help him turn ideas into working prototypes quickly. His hackathon work focuses on AI prototypes, problem-solving under time limits, and team collaboration.",
    spokenText:
      "He enjoys hackathons and coding sprints because they help him turn ideas into working prototypes quickly. His hackathon work focuses on A I prototypes, problem solving under time limits, and team collaboration."
  },
  {
    id: "activities",
    section: "activities",
    phrases: [
      "activities",
      "what activities does he do",
      "technical activities",
      "community participation",
      "project based learning"
    ],
    keywords: ["activities", "activity", "community", "learning", "participation", "practice"],
    response:
      "His activities include AI and ML exploration, project-based learning, coding practice, peer learning, and participation in technical discussions and collaborative development.",
    spokenText:
      "His activities include A I and machine learning exploration, project based learning, coding practice, peer learning, and participation in technical discussions and collaborative development."
  },
  {
    id: "contact",
    section: "contact",
    phrases: [
      "how can i contact him",
      "how to contact",
      "contact details",
      "reach out",
      "get in touch"
    ],
    keywords: ["contact", "reach", "touch", "connect"],
    response:
      "You can contact him through the contact section for email, phone, LinkedIn, GitHub, and resume links.",
    spokenText:
      "You can contact him through the contact section for email, phone, LinkedIn, GitHub, and resume links."
  },
  {
    id: "email",
    section: "contact",
    phrases: ["email", "mail id", "email address"],
    keywords: ["email", "mail"],
    response: "His email is srivatsankith.toopurani@gmail.com.",
    spokenText: "His email is srivatsankith dot toopurani at gmail dot com."
  },
  {
    id: "phone",
    section: "contact",
    phrases: ["phone number", "mobile number", "contact number", "call him"],
    keywords: ["phone", "mobile", "number", "call"],
    response: "His phone number is +91 9110883758.",
    spokenText: "His phone number is plus nine one, nine one one zero eight eight three seven five eight."
  },
  {
    id: "location",
    section: "contact",
    phrases: ["where is he from", "where is he located", "location", "based in"],
    keywords: ["location", "located", "based", "from", "bengaluru"],
    response: "He is based in Bengaluru, India.",
    spokenText: "He is based in Bengaluru, India."
  },
  {
    id: "linkedin",
    section: "contact",
    phrases: ["linkedin", "professional profile", "linked in"],
    keywords: ["linkedin", "professional", "profile"],
    response: "His LinkedIn profile is available in the contact section, and I can open it for you.",
    spokenText: "His LinkedIn profile is available in the contact section, and I can open it for you."
  },
  {
    id: "github",
    section: "contact",
    phrases: ["github", "git hub", "code profile", "repositories"],
    keywords: ["github", "git", "repository", "repositories", "code"],
    response: "His GitHub profile is available in the contact section, and I can open it for you.",
    spokenText: "His GitHub profile is available in the contact section, and I can open it for you."
  },
  {
    id: "resume",
    section: "contact",
    phrases: ["resume", "cv"],
    keywords: ["resume", "cv"],
    response: "His resume link is available in the contact section, and I can open it for you.",
    spokenText: "His resume link is available in the contact section, and I can open it for you."
  }
];

function openSectionFromChat(sectionKey) {
  const targetSection = document.querySelector(sectionMap[sectionKey]);
  if (!targetSection) {
    return;
  }

  setMenuState(false);
  window.location.hash = targetSection.id;
  requestAnimationFrame(() => {
    targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  setMiniPanelState(false);
}

function setProfileInitials(name) {
  const profileImageWrapper = document.querySelector(".hero-profile-image");
  if (!profileImageWrapper) return;

  const initials = name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // Set initials as a data attribute for the ::before pseudo-element to display
  if (initials) {
    profileImageWrapper.dataset.initials = initials;
  }
}

function resolveMediaUrl(url) {
  if (!url) {
    return "";
  }
  // For Base64 data URLs or absolute URLs, return them as is.
  if (/^(data:image|https?:\/\/)/i.test(url)) {
    return url;
  }
  // For relative paths (like /uploads/...), return them as is.
  // The browser will resolve them relative to the current domain.
  return url;
}

function getResumeEmbedUrl(url) {
  // This function is simplified. It now expects a direct link to a PDF.
  // The complex logic for handling various Google Drive links has been removed
  // as it's unreliable and was pointing to a local file path.
  // Simply return the URL provided in `externalLinks.resume`.
  return url || "";
}

function openResumeModal() {
  const modal = document.getElementById("resumeModal");
  const viewer = document.getElementById("resumePdfViewer");
  if (!modal || !viewer) {
    return;
  }

  viewer.src = getResumeEmbedUrl(externalLinks.resume);
  modal.style.display = "block";
  document.body.classList.add("modal-open");
}

function closeResumeModal() {
  const modal = document.getElementById("resumeModal");
  if (!modal) {
    return;
  }

  modal.style.display = "none";
  document.body.classList.remove("modal-open");
}

function renderProfileData(profileItems) {
  const profileImage = document.querySelector(".hero-profile-image img");
  const profileImageWrapper = profileImage?.closest(".hero-profile-image");
  const profileName = document.getElementById("heroProfileName");

  const defaultName = "T Srivatsankith";
  const currentName = profileName?.textContent?.trim() || defaultName;

  // Find the first profile item that has a description (image URL)
  const profile = profileItems.find((item) => item.description) || profileItems[0] || null;

  const imageUrl = profile ? resolveMediaUrl(profile.description) : null;

  if (imageUrl && profileImage) {
    profileImage.onload = () => {
      profileImageWrapper?.classList.add("has-photo");
    };
    profileImage.onerror = () => {
      console.warn(`Failed to load profile image from: ${imageUrl}`);
      profileImageWrapper?.classList.remove("has-photo");
      setProfileInitials(currentName); // Fallback to initials on error
    };
    profileImage.src = imageUrl;
  } else {
    // No image URL from backend, show initials
    profileImageWrapper?.classList.remove("has-photo");
    setProfileInitials(currentName);
  }
}

function safeWebUrl(value) {
  if (typeof value !== "string") return "";
  const url = value.trim();
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) return "";
  return new URL(url).href;
}

function escapeMarkup(value) {
  const characters = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (character) => characters[character]);
}

function projectRepository(project) {
  for (const value of [project.githubUrl, project.github]) {
    if (typeof value !== "string") continue;
    const url = value.trim();
    const candidate = /^(?:www\.)?github\.com\//i.test(url) ? `https://${url}` : url;
    const safe = safeWebUrl(candidate);
    if (safe) return safe;
  }
  return "";
}

function renderProjects(allProjects) {
  const gridContainer = document.querySelector("#projects .project-grid");
  const filterContainer = document.querySelector("#projects .project-filters");

  if (!gridContainer || !filterContainer) return;
  if (!allProjects) {
    gridContainer.innerHTML = `<p class="error-message">Failed to load projects.</p>`;
    return;
  }

  try {
    const mainCategories = {
      "AI/ML": ["ai/ml", "ai", "ml", "computer vision", "nlp", "generative ai", "data science"],
      "Full Stack": ["full stack", "web"],
    };

    const getProjectMainCategory = (project) => {
      const projectCat = project.category?.toLowerCase() || "";
      for (const mainCat in mainCategories) {
        if (mainCategories[mainCat].includes(projectCat)) {
          return mainCat;
        }
      }
      return null;
    };

    const projects = allProjects.map(p => ({ ...p, mainCategory: getProjectMainCategory(p) }));

    const displayCategories = ["All", ...new Set(projects.map(p => p.mainCategory).filter(Boolean))];

    renderFilters(displayCategories);
    renderProjects(projects);

    filterContainer.addEventListener("click", (event) => {
      if (event.target.matches(".project-filter")) {
        const selectedCategory = event.target.dataset.category;

        filterContainer.querySelector(".active")?.classList.remove("active");
        event.target.classList.add("active");

        const filteredProjects =
          selectedCategory === "All"
            ? projects
            : projects.filter((p) => p.mainCategory === selectedCategory);
        renderProjects(filteredProjects);
      }
    });
  } catch (error) {
    console.error("Project rendering failed:", error);
  }

  function renderFilters(categories) {
    if (categories.length <= 2) {
      filterContainer.style.display = "none";
      return;
    }
    filterContainer.innerHTML = categories
      .map(
        (cat, i) =>
          `<button class="project-filter ${i === 0 ? "active" : ""}" data-category="${cat}">${cat}</button>`
      )
      .join("");
  }

  function renderProjects(projectsToRender) {
    gridContainer.innerHTML = "";
    if (!projectsToRender.length) {
      gridContainer.innerHTML = `<p class="info-message">No projects found for this category.</p>`;
      return;
    }

    projectsToRender.forEach((project) => {
      const card = document.createElement("div");
      card.className = "card project-card";
      card.dataset.category = project.category || "";
      const github = projectRepository(project);
      const liveUrl = safeWebUrl(project.liveUrl);
      const videoUrl = safeWebUrl(project.videoUrl);

      const techStackHtml = project.techStack?.length
        ? `<div class="tech-stack">${project.techStack.map((tech) => `<span class="tech-chip">${tech}</span>`).join("")}</div>`
        : "";

      const highlightsHtml = project.highlights?.length
        ? `<ul class="project-highlights">${project.highlights.map((item) => `<li>✓ ${item}</li>`).join("")}</ul>`
        : "";

      const metricsHtml = project.metrics?.length
        ? `<div class="project-metrics">${project.metrics.map((item) => `<span>${item}</span>`).join("")}</div>`
        : "";

      const githubLogo = `<svg viewBox="0 0 16 16"><path d="M8 0C3.58 0 0 3.58 0 8a8.01 8.01 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52 0-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.49 7.49 0 0 1 8 4.69c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`;

      card.innerHTML = `
        <div class="project-image-wrapper">
          ${project.image ? `<img src="${escapeMarkup(resolveMediaUrl(project.image))}" alt="${escapeMarkup(project.title)}" loading="lazy">` : ""}
          ${project.featured ? `<div class="featured-badge">Featured</div>` : ""}
        </div>
        <div class="card-content">
          <h3 class="project-title">${escapeMarkup(project.title)}</h3>
          ${project.subtitle ? `<p class="project-subtitle">${project.subtitle}</p>` : ""}
          <p class="project-description">${escapeMarkup(project.description)}</p>
          ${techStackHtml}
          ${highlightsHtml}
          ${metricsHtml}
          <div class="card-actions">
            ${github ? `<a href="${escapeMarkup(github)}" target="_blank" rel="noopener noreferrer" class="btn-icon" aria-label="GitHub repository for ${escapeMarkup(project.title)}" title="GitHub repository">${githubLogo}</a>` : ""}
            ${liveUrl ? `<a href="${escapeMarkup(liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn-text">Live Demo</a>` : ""}
            ${videoUrl ? `<a href="${escapeMarkup(videoUrl)}" target="_blank" rel="noopener noreferrer" class="btn-text">Video</a>` : ""}
          </div>
        </div>
      `;
      gridContainer.appendChild(card);
    });
  }
}

function renderHackathonItems(items) {
  const container = document.querySelector("#hackathons .hackathon-grid");
  if (!container) {
    return;
  }

  if (!items.length) {
    container.innerHTML = `
      <div class="info-card">
        <h3>No hackathons yet</h3>
        <p>Hackathon content will appear here when added from the admin dashboard.</p>
      </div>
    `;
    return;
  }
  
  container.innerHTML = ""; // Clear existing content

  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "hackathon-card";
    
    const statusClass = (item.status || "").toLowerCase().replace(/\s+/g, '-');
    if (statusClass) {
      card.classList.add(`status-${statusClass}`);
    }

    const techStackHtml = item.techStack?.length
      ? `<div class="tech-stack">${item.techStack.map((tech) => `<span class="tech-chip">${tech}</span>`).join("")}</div>`
      : "";

    const achievementsHtml = item.achievements?.length
      ? `<ul class="hackathon-achievements">${item.achievements.map((ach) => `<li>${ach}</li>`).join("")}</ul>`
      : "";

    const githubLogo = `<svg viewBox="0 0 16 16"><path d="M8 0C3.58 0 0 3.58 0 8a8.01 8.01 0 0 0 5.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52 0-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.49 7.49 0 0 1 8 4.69c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>`;

    card.innerHTML = `
      <div class="hackathon-card-content">
        <div class="hackathon-header">
          <div class="hackathon-title-group">
            <h3 class="hackathon-title">${item.title}</h3>
            ${item.organization ? `<p class="hackathon-org">${item.organization}${item.year ? `, ${item.year}` : ''}</p>` : ''}
          </div>
          ${item.status ? `<div class="status-badge">${item.status}</div>` : ''}
        </div>
        ${item.projectName ? `<h4 class="hackathon-project-name">${item.projectName}</h4>` : ''}
        <p class="hackathon-description">${item.description}</p>
        ${achievementsHtml}
        ${techStackHtml}
      </div>
      <div class="hackathon-actions">
        ${item.githubUrl ? `<a href="${item.githubUrl}" target="_blank" rel="noopener noreferrer" class="btn-icon" aria-label="GitHub">${githubLogo}</a>` : ''}
        ${item.certificateUrl ? `<a href="${item.certificateUrl}" target="_blank" rel="noopener noreferrer" class="btn-text">Certificate</a>` : ''}
        ${item.presentationUrl ? `<a href="${item.presentationUrl}" target="_blank" rel="noopener noreferrer" class="btn-text">Presentation</a>` : ''}
        ${item.galleryUrl ? `<a href="${item.galleryUrl}" target="_blank" rel="noopener noreferrer" class="btn-text">Gallery</a>` : ''}
        ${item.videoUrl ? `<a href="${item.videoUrl}" target="_blank" rel="noopener noreferrer" class="btn-text">Video</a>` : ''}
      </div>
    `;
    container.appendChild(card);
  });
}

function renderActivityItems(items) {
  const container = document.querySelector("#activities .activity-list");
  if (!container) {
    return;
  }

  if (!items.length) {
    container.innerHTML = `
      <details class="activity-item">
        <summary>
          <h3>No activities yet</h3>
        </summary>
        <div class="activity-body">
          <p>Activity content will appear here when added from the admin dashboard.</p>
        </div>
      </details>
    `;
    return;
  }

  container.innerHTML = items
    .map(
      (item) => `
        <details class="activity-item">
          <summary>
            <h3>${item.title}</h3>
          </summary>
          <div class="activity-body">
            <p>${item.description}</p>
          </div>
        </details>
      `
    )
    .join("");
}

function renderInternshipItems(items) {
  const container = document.querySelector("#work-experience .activity-list");
  if (!container) {
    return;
  }

  if (!items.length) {
    container.innerHTML = `
      <details class="activity-item">
        <summary>
          <h3>No internships yet</h3>
        </summary>
        <div class="activity-body">
          <p>Internship content will appear here when added from the admin dashboard.</p>
        </div>
      </details>
    `;
    return;
  }

  const skillsHtml = (skills) => {
    if (!skills || !skills.length) return "";
    return `<div class="work-skills"><strong>Skills:</strong> ${skills.map(escapeMarkup).join(", ")}</div>`;
  };

  container.innerHTML = items
    .map(
      (item) => {
        const certificate = safeWebUrl(item.certificateUrl);
        return `
        <details class="activity-item">
          <summary>
            <h3>${escapeMarkup(item.title)}</h3>
          </summary>
          <div class="activity-body">
            <p>${escapeMarkup(item.description)}</p>
            ${skillsHtml(item.skills)}
            ${certificate ? `<a class="btn-text certificate-link" href="${escapeMarkup(certificate)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">↗</span> View certificate</a>` : ""}
          </div>
        </details>
      `;
      }
    )
    .join("");
}

function renderEditableSkills(skills) {
  for (const panel of document.querySelectorAll("[data-skill-panel]")) {
    const category = skills.filter((skill) => skill.category === panel.dataset.skillPanel);
    panel.innerHTML = category.map((skill) => {
      const url = safeWebUrl(skill.url);
      return `
        <article class="skill-card">
          <h3>${escapeMarkup(skill.name)}</h3>
          <p class="skill-level">${escapeMarkup(skill.level)}</p>
          ${skill.example || url ? `<details class="skill-example">
            <summary>See how I used it</summary>
            ${skill.example ? `<p>${escapeMarkup(skill.example)}</p>` : ""}
            ${url ? `<a class="btn-text" href="${escapeMarkup(url)}" target="_blank" rel="noopener noreferrer">View example</a>` : ""}
          </details>` : ""}
        </article>`;
    }).join("") || '<p class="info-message">No skills in this category yet.</p>';
  }
}

function renderEditableContact(contact) {
  const phone = document.querySelector("#contact .contact-info a[href^='tel:']");
  phone.textContent = contact.phone;
  phone.href = `tel:${contact.phone.replace(/[^\d+]/g, "")}`;
  phone.parentElement.hidden = !contact.phone;

  const location = document.querySelector("#contact [data-contact-location]");
  location.textContent = contact.location ? `Location: ${contact.location}` : "";
  location.hidden = !contact.location;

  const email = document.querySelector("#contact .email-link");
  email.href = `mailto:${contact.email}`;
  email.hidden = !contact.email;

  for (const [key, label] of [["github", "GitHub"], ["linkedin", "LinkedIn"]]) {
    const url = safeWebUrl(contact[key]);
    externalLinks[key] = url;
    const entry = conversationEntries.find((item) => item.id === key);
    entry.response = entry.spokenText = url
      ? `His ${label} profile is available in the contact section, and I can open it for you.`
      : `No public ${label} profile is listed.`;
    for (const link of document.querySelectorAll(`#contact .${key}-link, .hero-socials [aria-label="${label}"]`)) {
      link.hidden = !url;
      if (url) link.href = url;
      else link.removeAttribute("href");
    }
  }
  const responses = {
    email: contact.email ? `His email is ${contact.email}.` : "No public email is listed.",
    phone: contact.phone ? `His phone number is ${contact.phone}.` : "No public phone number is listed.",
    location: contact.location ? `He is based in ${contact.location}.` : "No public location is listed."
  };
  for (const [id, response] of Object.entries(responses)) {
    const entry = conversationEntries.find((item) => item.id === id);
    entry.response = entry.spokenText = response;
  }
}

async function loadEditableSections() {
  try {
    const response = await fetch(`${API_BASE}/sections`, { cache: "no-store" });
    if (!response.ok) throw new Error("Unable to load portfolio sections.");
    const { about, skills, journey, contact } = await response.json();
    document.querySelector("#about p").textContent = about.bio;
    renderEditableSkills(skills);
    document.querySelector("#experience .timeline").innerHTML = journey.map((item) => `
      <li>
        <span class="timeline-period">${escapeMarkup(item.period)}</span>
        <span class="timeline-content">${escapeMarkup(item.detail)}</span>
      </li>`
    ).join("");
    renderEditableContact(contact);
  } catch (error) {
    console.error("Editable section load failed:", error);
  }
}

async function handleContactSubmit(event) {
  event.preventDefault();

  const form = event.target;
  const data = {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    message: document.getElementById("message").value.trim()
  };

  try {
    const response = await fetch(`${API_BASE}/contact`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    });

    const result = await response.json();
    alert(result.message || "Message sent.");

    if (response.ok) {
      form.reset();
    }
  } catch (error) {
    console.error("Contact submission failed:", error);
    alert("Unable to send message right now. Please try again later.");
  }
}

function handleAdminLogin() {
  // Redirect to admin page - login will be handled there
  window.location.href = "admin.html";
}

function normalizeCommand(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function includesAny(query, items = []) {
  return items.some((item) => query.includes(item));
}

function countKeywordMatches(query, keywords = []) {
  return keywords.reduce((count, keyword) => count + (query.includes(keyword) ? 1 : 0), 0);
}

function findSectionIntent(query) {
  return Object.entries(topicAliases).find(([, aliases]) =>
    aliases.some((alias) => query.includes(alias))
  )?.[0];
}

function findExternalIntent(query) {
  if (includesAny(query, ["linkedin", "linked in", "professional profile"])) {
    return "linkedin";
  }

  if (includesAny(query, ["github", "git hub", "repository profile", "code profile"])) {
    return "github";
  }

  if (includesAny(query, ["resume", "cv"])) {
    return "resume";
  }

  return null;
}

function wantsToOpenLink(query) {
  return includesAny(query, ["open", "show", "take me to", "go to", "visit", "launch"]);
}

function wantsNavigation(query) {
  return includesAny(query, ["open", "show", "take me", "go to", "navigate", "scroll", "bring me"]);
}

function isFollowUpQuestion(query) {
  return (
    query.split(" ").length <= 6 &&
    includesAny(query, ["what about", "tell me more", "more", "and", "also", "what else", "explain"])
  );
}

function scoreEntry(query, entry) {
  const phraseScore = entry.phrases.reduce((score, phrase) => score + (query.includes(phrase) ? 4 : 0), 0);
  const keywordScore = countKeywordMatches(query, entry.keywords);
  const nameBonus =
    includesAny(query, ["ankith", "srivatsankith", "srivats ankith"]) &&
    entry.section !== "contact"
      ? 1
      : 0;

  return phraseScore + keywordScore + nameBonus;
}

function findBestEntry(query) {
  let bestEntry = null;
  let bestScore = 0;

  conversationEntries.forEach((entry) => {
    const score = scoreEntry(query, entry);
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  });

  return bestScore >= 2 ? bestEntry : null;
}

function findProjectDetailEntry(query) {
  const isProjectQuestion = includesAny(query, [
    "project",
    "projects",
    "tell me about",
    "what is",
    "what does",
    "details",
    "detail",
    "about"
  ]);

  if (!isProjectQuestion) {
    return null;
  }

  const projectEntries = conversationEntries.filter((entry) =>
    ["medgraphx", "chitti-project", "facial-recognition", "hand-gesture"].includes(entry.id)
  );

  let bestProject = null;
  let bestScore = 0;

  projectEntries.forEach((entry) => {
    const score = scoreEntry(query, entry);
    if (score > bestScore) {
      bestScore = score;
      bestProject = entry;
    }
  });

  return bestScore >= 2 ? bestProject : null;
}

function getFallbackResponse(query, sectionIntent) {
  if (sectionIntent) {
    const sectionDefaults = {
      about: conversationEntries.find((entry) => entry.id === "intro"),
      skills: conversationEntries.find((entry) => entry.id === "skills"),
      projects: conversationEntries.find((entry) => entry.id === "projects-overview"),
      hackathons: conversationEntries.find((entry) => entry.id === "hackathons"),
      "work-experience": conversationEntries.find((entry) => entry.id === "internship"),
      activities: conversationEntries.find((entry) => entry.id === "activities"),
      experience: conversationEntries.find((entry) => entry.id === "education"),
      journey: conversationEntries.find((entry) => entry.id === "education"),
      contact: conversationEntries.find((entry) => entry.id === "contact"),
      home: conversationEntries.find((entry) => entry.id === "intro")
    };

    if (sectionDefaults[sectionIntent]) {
      return sectionDefaults[sectionIntent];
    }
  }

  if (isFollowUpQuestion(query) && lastTopic) {
    const followUpEntry = conversationEntries.find((entry) => entry.section === lastTopic);
    if (followUpEntry) {
      return followUpEntry;
    }
  }

  return {
    response:
      "I can answer questions about Srivatsankith's background, education, CGPA, skills, projects, interests, internship status, location, contact details, GitHub, LinkedIn, and resume.",
    spokenText:
      "I can answer questions about Srivatsankith's background, education, C G P A, skills, projects, interests, internship status, location, contact details, GitHub, LinkedIn, and resume."
  };
}

function handleMiniCommand(rawText) {
  const text = rawText.trim();
  if (!text) {
    return;
  }

  try {
    const query = normalizeCommand(text);
    const sectionIntent = Object.prototype.hasOwnProperty.call(sectionMap, query)
      ? query
      : findSectionIntent(query);
    const externalIntent = findExternalIntent(query);
    const bestEntry = findProjectDetailEntry(query) || findBestEntry(query);
    const responseData = bestEntry || getFallbackResponse(query, sectionIntent);

    addUser(text);

    if (externalIntent && wantsToOpenLink(query)) {
      if (!externalLinks[externalIntent]) {
        addBotMessage(responseData.response, { speak: true, spokenText: responseData.spokenText });
        return;
      }
      addBotMessage(`Opening ${externalIntent}.`, {
        speak: true,
        spokenText: `Opening ${externalIntent}.`
      });

      if (externalIntent === "resume") {
        openResumeModal();
      } else {
        window.open(externalLinks[externalIntent], "_blank", "noopener,noreferrer");
      }

      if (responseData.section) {
        openSectionFromChat(responseData.section);
        lastTopic = responseData.section;
      }
      miniInput.value = text;
      return;
    }

    if (query.includes("admin login") || query.includes("login as admin") || query.includes("admin signin")) {
      addBotMessage("Opening admin login dialog...");
      handleAdminLogin();
      return;
    }

    addBotMessage(responseData.response, {
      speak: true,
      spokenText: responseData.spokenText || responseData.response
    });

    if (responseData.section) {
      openSectionFromChat(responseData.section);
      lastTopic = responseData.section;
    } else if (sectionIntent && wantsNavigation(query)) {
      openSectionFromChat(sectionIntent);
      lastTopic = sectionIntent;
    }

    miniInput.value = text;
  } catch (error) {
    console.error("CHITTI command handling failed:", error);
    addBotMessage("Something went wrong while processing that message. Please try again.", {
      speak: false
    });
  }
}

function handleMiniSend() {
  const text = miniInput.value.trim();
  handleMiniCommand(text);
  miniInput.value = "";
}

function setMicState(listening) {
  if (!miniMic) {
    return;
  }

  miniMic.classList.toggle("listening", listening);
  miniMic.setAttribute("aria-pressed", String(listening));
  miniMic.querySelector("span").innerText = listening ? "Stop" : "Mic";
}

if (recognition) {
  recognition.lang = "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.addEventListener("start", () => {
    isListening = true;
    synth?.cancel();
    setMicState(true);
    addBotMessage("Listening... ask me anything about Srivatsankith.", { speak: false });
  });

  recognition.addEventListener("result", (event) => {
    const transcript = event.results[0][0].transcript.trim();
    miniInput.value = transcript;
    handleMiniCommand(transcript);
    miniInput.value = "";
  });

  recognition.addEventListener("end", () => {
    isListening = false;
    setMicState(false);

    if (pendingSpeech) {
      const nextSpeech = pendingSpeech;
      pendingSpeech = "";
      speakBot(nextSpeech);
    }
  });

  recognition.addEventListener("error", (event) => {
    isListening = false;
    setMicState(false);
    pendingSpeech = "";

    if (event.error === "not-allowed") {
      addBotMessage("Microphone access is blocked. Please allow mic permission and try again.", { speak: false });
      return;
    }

    addBotMessage("I couldn't catch that. Please try again by voice or text.", { speak: false });
  });
} else if (miniMic) {
  miniMic.disabled = true;
  miniMic.querySelector("span").innerText = "N/A";
  miniMic.setAttribute("aria-label", "Voice input not supported on this browser");
}

document.querySelectorAll("[data-open-resume-modal]").forEach((trigger) => {
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    openResumeModal();
  });
});

document.querySelector(".close-modal-btn")?.addEventListener("click", closeResumeModal);
document.getElementById("resumeModal")?.addEventListener("click", (event) => {
  if (event.target === event.currentTarget) {
    closeResumeModal();
  }
});

miniBtn?.addEventListener("click", toggleMiniPanel);
miniBtn?.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    toggleMiniPanel();
  }
});

miniMic?.addEventListener("click", () => {
  if (!recognition) {
    addBotMessage(
      "Voice input is not supported in this browser. Please use Chrome or Edge and type your question for now.",
      { speak: false }
    );
    return;
  }

  if (isListening) {
    recognition.stop();
    return;
  }

  if (miniPanel.style.display !== "flex") {
    toggleMiniPanel();
  }

  try {
    recognition.start();
  } catch (error) {
    console.error("Speech recognition failed to start:", error);
    addBotMessage(
      "I couldn't start voice input. Please check microphone permission and try again in Chrome or Edge.",
      { speak: false }
    );
  }
});

document.addEventListener("click", () => {
  if (!synth) {
    return;
  }

  synth.getVoices();
}, { once: true });

miniSend?.addEventListener("click", handleMiniSend);
miniInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    handleMiniSend();
  }
});

function initRoleTypingAnimation() {
  const target = document.querySelector(".typed-role");
  if (!target) return;

  const roles = [
    "Aspiring AI & ML Engineer",
    "Final-Year Engineering Student",
    "Tech Enthusiast",
  ];

  let roleIndex = 0;
  let charIndex = 0;
  let isDeleting = false;
  const typingSpeed = 100;
  const deletingSpeed = 50;
  const delayBetweenRoles = 2000;

  function type() {
    const currentRole = roles[roleIndex];

    if (isDeleting) {
      // Deleting
      target.textContent = currentRole.substring(0, charIndex - 1);
      charIndex--;
    } else {
      // Typing
      target.textContent = currentRole.substring(0, charIndex + 1);
      charIndex++;
    }

    let typeDelay = isDeleting ? deletingSpeed : typingSpeed;

    if (!isDeleting && charIndex === currentRole.length) {
      typeDelay = delayBetweenRoles;
      isDeleting = true;
    } else if (isDeleting && charIndex === 0) {
      isDeleting = false;
      roleIndex = (roleIndex + 1) % roles.length;
      typeDelay = 500; // Pause before typing new word
    }

    setTimeout(type, typeDelay);
  }

  setTimeout(type, 250);
}

async function loadHomepageData() {
  try {
    const response = await fetch(`${API_BASE}/home`);
    if (!response.ok) {
      throw new Error(`Homepage data fetch failed: ${response.statusText}`);
    }
    const data = await response.json();

    renderProfileData(data.profile || []);
    renderProjects(data.projects || []);
    renderHackathonItems(data.hackathons || []);
    renderInternshipItems(data.workExperience || []);
    renderActivityItems(data.activities || []);

    // All content is loaded and rendered, remove skeleton loaders
    document.body.classList.remove("loading");

  } catch (error) {
    console.error("Failed to load homepage data:", error);
    // Optionally, display a global error message to the user
  }
}

document.getElementById("contactForm")?.addEventListener("submit", handleContactSubmit);

loadHomepageData();
loadEditableSections();

document.addEventListener("DOMContentLoaded", () => {
  // The neural background is supplied as a static image through CSS.
  initRoleTypingAnimation();
});
