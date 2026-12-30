FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./

# Cloud.ru Container Apps runs containers as UID 1000 (user "node" has UID 1000).
USER node

EXPOSE 8080
CMD ["node", "server.js"]
