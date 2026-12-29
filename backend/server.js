const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const connect = require('./db');
const authorize = require('./middleware/authMiddleware');
const defaults = require('./defaults.json');
const app = express();
const Portfolio = mongoose.model('Portfolio', new mongoose.Schema({
  _id: String, data: mongoose.Schema.Types.Mixed
}, { timestamps: true }));

app.disable('x-powered-by');
app.get(['/', '/index.html', '/index.html.html', '/admin', '/admin.html'], (req, res) =>
  res.sendFile(path.resolve(__dirname, '../index.html.html')));
app.get('/healthz', (req,res) => {
  res.set('Cache-Control','no-store').sendStatus(mongoose.connection.readyState === 1 ? 200 : 503);
});

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api/auth', express.json({limit:'4kb'}), require('./routes/auth'));
app.use('/api/contact', express.json({limit:'16kb'}), require('./routes/contact'));
// Existing public URLs and the new studio share a single resume handler.
app.use(['/api/resume','/api/sections/resume'], require('./routes/resume'));
app.get('/assets/resume.pdf', (req,res) => res.redirect(302, '/api/resume'));
app.use('/api/home', require('./routes/home'));
app.use('/api/projects', express.json({limit:'5mb'}), require('./routes/projects'));
app.use('/api/content', express.json({limit:'5mb'}), require('./routes/content'));
app.use('/api/sections', express.json({limit:'5mb'}), require('./routes/sections'));
app.get('/api/defaults', (req,res) => res.json(defaults));

// Adapt existing records on read. Only an authenticated save writes changes.
function currentPortfolio(data) {
  const oldProfile = /^https?:\/\/(?:www\.)?github\.com\/Sri-Coder1\/?$/i;
  if (oldProfile.test(data.profile.github)) data.profile.github = defaults.profile.github;
  data.profile.instagram ??= defaults.profile.instagram;
  data.skills = data.skills.filter(group => group.category.trim().toLowerCase() !== 'computer science fundamentals');
  for (const project of data.projects) {
    if (oldProfile.test(project.repo)) project.repo = data.profile.github;
  }
  for (const item of [...data.projects, ...data.internships]) item.photos ??= [];
  return data;
}

app.get('/api/portfolio', async (req, res, next) => {
  try {
    const doc = await Portfolio.findById('main').lean();
    res.json(doc?.data ? currentPortfolio(doc.data) : defaults);
  } catch (error) { next(error); }
});

function valid(value, sample, key = '') {
  if (key === 'photos')
    return Array.isArray(value) && value.length <= 30 && value.every(photo => photo && valid(photo, '', 'img'));
  if (Array.isArray(sample))
    return Array.isArray(value) && value.length <= 300 && value.every(item => valid(item, sample[0]));
  if (typeof sample === 'object')
    return value && value.constructor === Object &&
      Object.keys(value).every(k => Object.hasOwn(sample, k) || (k === 'abstract' && 'img' in sample && typeof value[k] === 'string')) &&
      Object.entries(sample).every(([k,v]) => valid(value[k], v, k) || (k === 'note' && typeof value.abstract === 'string'));
  if (typeof value !== 'string') return false;
  if (key === 'portrait' || key === 'img')
    return !value || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value);
  if (['github','linkedin','instagram','portfolio','repo'].includes(key))
    return !value || (/^https?:\/\//i.test(value) && URL.canParse(value));
  return value.length <= 30000;
}

app.put('/api/portfolio', authorize, express.json({limit:'12mb'}), async (req,res,next) => {
  if (!valid(req.body, defaults)) return res.status(400).json({message:'Check the images and web links.'});
  try {
    await Portfolio.updateOne({_id:'main'}, {$set:{data:req.body}}, {upsert:true});
    res.sendStatus(204);
  } catch (error) { next(error); }
});
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({message: status === 413 ? 'Upload too large. Try fewer or smaller images.' : 'Request failed.'});
});

async function initialize() {
  await connect();
  await Portfolio.updateOne(
    { _id: 'main' }, { $setOnInsert: { data: defaults } },
    { upsert: true, timestamps: false }
  );
}

if (require.main === module) initialize().then(() => {
  const port = Number(process.env.PORT || 8080);
  app.listen(port, '0.0.0.0', () => console.log('Portfolio listening on port ' + port));
}).catch(error => {
  console.error('MongoDB startup failed. Check MONGODB_URI and network access.', error.name);
  process.exit(1);
});
module.exports = {app, initialize};
