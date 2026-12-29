const router = require("express").Router();
const nodemailer = require("nodemailer");

const Contact = require("../models/Contact");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === "true",
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 12000,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

router.post("/", async (req, res) => {
  const { name, email, phone, message } = req.body;

  if (![name,email,message].every(v => typeof v === 'string' && v.trim()) ||
      name.length > 120 || /[\r\n]/.test(name) || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length > 6000 ||
      (phone !== undefined && typeof phone !== 'string')) {
    return res.status(400).json({ message: "Name, email, and message are required." });
  }

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: process.env.CONTACT_TO_EMAIL,
    subject: `New contact message from ${name}`,
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || "N/A"}\n\nMessage:\n${message}`,
    replyTo: email
  };

  try {
    await Contact.create({ name, email, phone: phone || "", message });
  } catch (err) {
    console.error("Contact insert failed:", err.name);
    return res.status(500).json({ message: "Database error" });
  }

  // Cloud Run can suspend CPU after the HTTP response. Finish SMTP first.
  if (process.env.SMTP_HOST && process.env.CONTACT_TO_EMAIL) {
    try {
      await transporter.sendMail(mailOptions);
    } catch (error) {
      console.error("Notification failed:", error.code);
    }
  }
  res.status(201).json({message:"Message received"});
});

module.exports = router;
