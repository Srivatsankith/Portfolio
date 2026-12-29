const express = require('express');
const mongoose = require('mongoose');
const path = require('node:path');
const bundledPdf = path.resolve(__dirname,'../../assets/resume.pdf');
const oldSections = () => mongoose.connection.collection('portfolioSections');
const authorize = require('../middleware/authMiddleware');
const router = express.Router();

// Store one public PDF independently of the editable portfolio JSON.
const Resume = mongoose.model('Resume', new mongoose.Schema({
  _id: String,
  pdf: {type: Buffer, required: true}
}, {timestamps:true}));

router.get('/status', async (req, res, next) => {
  try {
    const doc = await Resume.findById('main', 'updatedAt').lean();
    if (doc) return res.json({available:true, updatedAt:doc.updatedAt});
    const previous = await oldSections().findOne({_id:'resume'}, {projection:{_id:1}});
    res.json({available:true, source:previous ? 'previous-upload' : 'bundled'});
  } catch (error) { next(error); }
});

router.get('/', async (req, res, next) => {
  try {
    const resume = await Resume.findById('main');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="Resume.pdf"',
      'X-Content-Type-Options': 'nosniff'
    });
    if (resume) return res.send(resume.pdf);
    const previous = await oldSections().findOne({_id:'resume'});
    if (!previous) return res.sendFile(bundledPdf);
    const bytes = Buffer.isBuffer(previous.value) ? previous.value : previous.value.value();
    return res.send(Buffer.from(bytes));
  } catch (error) { next(error); }
});

router.put('/', authorize, express.raw({type:'application/pdf', limit:'8mb'}), async (req, res, next) => {
  const pdf = req.body;
  if (!Buffer.isBuffer(pdf) || !/^%PDF-[12]\.\d/.test(pdf.toString('latin1',0,8)) ||
      !/startxref\s+\d+\s+%%EOF\s*$/.test(pdf.subarray(-1024).toString('latin1'))) {
    return res.status(400).json({message:'Choose a complete PDF document.'});
  }
  try {
    const doc = await Resume.findOneAndUpdate(
      {_id:'main'}, {$set:{pdf}}, {upsert:true, new:true, projection:{updatedAt:1}}
    );
    res.json({available:true, updatedAt:doc.updatedAt});
  } catch (error) { next(error); }
});

router.use((error, req, res, next) => {
  if (error.status === 413) return res.status(413).json({message:'Choose a PDF up to 8 MB.'});
  next(error);
});

module.exports = router;
