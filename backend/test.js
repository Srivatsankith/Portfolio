const test = require('node:test');
const assert = require('node:assert/strict');
process.env.JWT_SECRET = require('node:crypto').randomBytes(32).toString('hex');
process.env.SMTP_HOST = '';
const {app} = require('./server');
const Portfolio = require('mongoose').model('Portfolio');
const Admin = require('./models/Admin');
const Contact = require('./models/Contact');
const Resume = require('mongoose').model('Resume');

test('new layout, login, publishing and contact', async t => {
  let saved, contact;
  let resume;
  Resume.findById = () => Object.assign(Promise.resolve(resume), {
    lean: async () => resume && {updatedAt:resume.updatedAt}
  });
  Resume.findOneAndUpdate = async (query, update) => {
    assert.equal(query._id,'main');
    resume = new Resume({...update.$set, updatedAt:new Date()});
    return resume;
  };
  Portfolio.findById = () => ({lean: async () => saved});
  Portfolio.updateOne = async (_, update) => { saved = update.$set; };
  Admin.findOne = async () => ({_id:'test', username:'tester', password:require('bcryptjs').hashSync('test',4)});
  Contact.create = async data => { contact = data; };
  const server = app.listen(0,'127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server,'listening');
  const request = (path, method, body, token) => fetch('http://127.0.0.1:'+server.address().port+path,{
    method, headers:{'Content-Type':'application/json',Authorization:token?'Bearer '+token:''},
    body: JSON.stringify(body)
  });
  const html = await (await request('/')).text();
  assert.match(html,/id="adminStudio"/);
  assert.match(html,/id="resumeLink"[^>]*href="\/api\/resume"/);
  assert.match(html,/id="resumePdf"/);
  assert.doesNotMatch(html,/resumeModal|resumePrintable/);
  assert.doesNotMatch(html,/const ADMIN_PASS|const JWT_SECRET/);
  new Function(html.split('<script>')[1].split('</script>')[0]);
  assert.equal((await request('/backend/.env')).status,404);
  const path = '/api/portfolio';
  const data = await (await request(path)).json();
  assert.deepEqual(data, await (await request('/api/defaults')).json());
  const legacy = structuredClone(data);
  legacy.profile.github = 'https://github.com/Sri-Coder1';
  legacy.projects[0].repo = legacy.profile.github;
  legacy.projects[1].repo = 'https://github.com/example/project';
  delete legacy.profile.instagram;
  legacy.skills.push({category:'Computer Science Fundamentals',items:['Algorithms']});
  for (const item of [...legacy.projects,...legacy.internships]) delete item.photos;
  saved = {data:legacy};
  const restored = await (await request(path)).json();
  assert.equal(restored.profile.github,'https://github.com/Srivatsankith');
  assert.equal(restored.profile.instagram,'https://www.instagram.com/ankith_t_/');
  assert.equal(restored.projects[0].repo,restored.profile.github);
  assert.equal(restored.projects[1].repo,legacy.projects[1].repo);
  assert.deepEqual(restored.skills,data.skills);
  assert.deepEqual(restored.internships[0].photos,[]);
  assert.equal((await request(path,'PUT',data)).status,401);
  const {token} = await (await request('/api/auth/login','POST',{username:'tester',password:'test'})).json();
  const upload = (body, auth = token) => fetch('http://127.0.0.1:'+server.address().port+'/api/resume', {
    method:'PUT', headers:{'Content-Type':'application/pdf', Authorization:auth ? 'Bearer '+auth : ''},body
  });
  const sample = Buffer.from('%PDF-1.7\n%Mock binary \xff\nstartxref\n12\n%%EOF\n','latin1');
  let previous = null;
  t.mock.method(require('mongoose').connection.collection('portfolioSections'), 'findOne', async () => previous);
  const bundled = await request('/api/resume');
  assert.equal(bundled.status,200);
  assert.deepEqual(Buffer.from(await bundled.arrayBuffer()), require('node:fs').readFileSync(require.resolve('../assets/resume.pdf')));
  assert.deepEqual(await (await request('/api/resume/status')).json(), {available:true, source:'bundled'});
  previous = {value: Buffer.from('%PDF-1.4 previous')};
  assert.deepEqual(Buffer.from(await (await request('/api/resume')).arrayBuffer()), previous.value);
  assert.equal((await upload(sample,null)).status,401);
  assert.equal((await upload('not a PDF')).status,400);
  assert.equal((await upload(sample)).status,200);
  assert.equal((await (await request('/api/resume/status')).json()).available,true);
  const first = await request('/api/resume');
  assert.match(first.headers.get('content-type'),/application\/pdf/);
  assert.match(first.headers.get('content-disposition'),/^inline/);
  assert.deepEqual(Buffer.from(await first.arrayBuffer()),sample);
  const replacement = Buffer.from(sample);
  replacement[7] = 54;
  assert.equal((await upload(replacement)).status,200);
  assert.equal((await upload('%PDF-1.7 truncated')).status,400);
  assert.deepEqual(Buffer.from(await (await request('/api/resume')).arrayBuffer()),replacement);
  data.profile.name = 'Edited';
  data.skills.push({category:'Design',items:['Figma']});
  data.projects[0].photos = ['data:image/jpeg;base64,YQ=='];
  data.internships[0].photos = ['data:image/png;base64,YQ=='];
  assert.equal((await request(path,'PUT',data,token)).status,204);
  assert.deepEqual(await (await request(path)).json(),data);
  data.projects[0].photos = ['javascript:void(0)'];
  assert.equal((await request(path,'PUT',data,token)).status,400);
  data.projects[0].photos = [];
  data.profile.instagram = 'javascript:void(0)';
  assert.equal((await request(path,'PUT',data,token)).status,400);
  data.profile.instagram = '';
  data.profile.github = 'javascript:void(0)';
  assert.equal((await request(path,'PUT',data,token)).status,400);
  assert.equal((await request('/api/contact','POST',{name:'Test',email:'test@example.org',message:'Hello'})).status,201);
  assert.equal(contact.message,'Hello');
});
