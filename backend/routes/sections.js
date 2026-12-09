const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const auth = require("../middleware/authMiddleware");
const defaults = require("../section-defaults.json");

const router = express.Router();
const maxPdfBytes = 5 * 1024 * 1024;
const categories = new Set(["languages", "libraries", "databases", "tools"]);
const sections = () => mongoose.connection.collection("portfolioSections");

function text(value, maxLength, required = false) {
  const result = typeof value === "string" ? value.trim() : "";
  if (result.length > maxLength || (required && !result)) {
    throw new Error(`Enter valid text up to ${maxLength} characters in each required field.`);
  }
  return result;
}

function webUrl(value) {
  const url = text(value, 2048);
  if (!url) return "";
  if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) {
    throw new Error("Links must start with https:// or http://.");
  }
  return url;
}

const validate = {
  about: (data) => ({ bio: text(data.bio, 5000, true) }),
  contact: (data) => {
    const email = text(data.email, 254);
    const phone = text(data.phone, 50);
    if (email && !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {
      throw new Error("Enter a valid public email address.");
    }
    if (phone && !/^[+\d().\s-]+$/.test(phone)) {
      throw new Error("Enter a valid phone number.");
    }
    return {
      email, phone, location: text(data.location, 150),
      github: webUrl(data.github), linkedin: webUrl(data.linkedin)
    };
  },
  journey: (rows) => validateRows(rows, (row) => ({
    period: text(row.period, 80, true),
    detail: text(row.detail, 1000, true)
  })),
  skills: (rows) => validateRows(rows, (row) => {
    if (!categories.has(row.category)) throw new Error("Choose a skill category.");
    return {
      category: row.category,
      name: text(row.name, 80, true),
      level: text(row.level, 60, true),
      example: text(row.example, 500),
      url: webUrl(row.url)
    };
  })
};

function validateRows(rows, mapRow) {
  if (!Array.isArray(rows) || rows.length > 100 || rows.some((row) => !row || typeof row !== "object")) {
    throw new Error("Enter up to 100 valid entries.");
  }
  return rows.map(mapRow);
}

router.get("/", async (req, res, next) => {
  try {
    const saved = await sections().find({ _id: { $in: Object.keys(defaults) } }).toArray();
    const data = { ...defaults };
    for (const section of saved) data[section._id] = section.value;
    res.json(data);
  } catch (error) {
    next(error);
  }
});

router.get("/resume", async (req, res, next) => {
  try {
    const resume = await sections().findOne({ _id: "resume" });
    res.set({
      "Cache-Control": "no-cache",
      "Content-Disposition": 'inline; filename="resume.pdf"',
      "X-Content-Type-Options": "nosniff"
    });
    if (!resume) {
      return res.sendFile(path.join(__dirname, "../../assets/resume.pdf"));
    }
    res.type("pdf").send(Buffer.isBuffer(resume.value) ? resume.value : resume.value.value());
  } catch (error) {
    next(error);
  }
});

router.put("/resume", auth, express.raw({ type: "application/pdf", limit: maxPdfBytes }), async (req, res, next) => {
  const pdf = req.body;
  if (!Buffer.isBuffer(pdf) || pdf.subarray(0, 5).toString() !== "%PDF-" ||
      !pdf.subarray(-1024).includes("%%EOF")) {
    return res.status(400).json({ message: "Choose a valid PDF file." });
  }
  try {
    await sections().updateOne({ _id: "resume" }, { $set: { value: pdf } }, { upsert: true });
    res.json({ message: "Resume updated." });
  } catch (error) {
    next(error);
  }
});

router.put("/:section", auth, async (req, res, next) => {
  const { section } = req.params;
  if (!Object.hasOwn(validate, section)) {
    return res.status(404).json({ message: "Section not found." });
  }
  let value;
  try {
    value = validate[section](req.body || {});
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
  try {
    await sections().updateOne({ _id: section }, { $set: { value } }, { upsert: true });
    res.json({ message: "Section updated." });
  } catch (error) {
    next(error);
  }
});

router.use((error, req, res, next) => {
  if (error.status === 413) {
    return res.status(413).json({ message: "The resume must be 5 MB or smaller." });
  }
  console.error("Portfolio section request failed:", error.message);
  res.status(500).json({ message: "Unable to complete the section request." });
});

module.exports = router;
