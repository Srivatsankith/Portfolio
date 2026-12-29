# Portfolio

Run `.\node.exe backend/server.js` from the project root on this machine.
With Node 22 and npm installed, use `npm ci --prefix backend` then `npm start --prefix backend`.
Open http://localhost:8080/ or http://localhost:8080/admin for the editor.
Use the existing MongoDB admin username and password. Rotate the previously exposed password before publishing.

The server reads backend/.env or deployment environment variables. Keep MONGODB_URI, JWT_SECRET and SMTP settings private. Login checks the admins collection. Changing ADMIN_PASSWORD in the environment alone does not change the bcrypt hash stored in MongoDB.

The only frontend is index.html.html. Serve it through Express. On first startup the server inserts backend/defaults.json into portfolios under main if missing. Existing records are adapted on read. Save & Apply publishes the full document, including project and internship photos. The first project photo appears on the card. Portrait and achievement image uploads trigger an immediate save. The request limit is 12 MiB. Contact submissions go into contacts before an SMTP notification is attempted.

In Admin Studio → Profile & Hero, select a PDF up to 8 MB and click Publish Resume. This replaces the public PDF immediately, separately from Save & Apply. View Resume and the homepage Resume button open the current PDF from the resumes collection. If no new PDF exists, the server serves a previous upload or falls back to assets/resume.pdf.

Run `node backend/test.js` for isolated HTTP tests. Build Docker from the repository root. Keep the local .legacy backup private and out of deployments.
