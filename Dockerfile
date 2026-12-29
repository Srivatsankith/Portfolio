FROM node:22-slim
WORKDIR /app/backend
ENV NODE_ENV=production
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY backend/db.js backend/server.js backend/defaults.json backend/section-defaults.json ./
COPY backend/middleware/ ./middleware/
COPY backend/models/ ./models/
COPY backend/routes/ ./routes/
COPY index.html.html /app/
COPY assets/resume.pdf /app/assets/resume.pdf
USER node
EXPOSE 8080
CMD ["node", "server.js"]
