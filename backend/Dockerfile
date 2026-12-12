FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev

FROM node:22-alpine AS production
ENV NODE_ENV=production
WORKDIR /app

COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json server.js ./

RUN addgroup -S app && adduser -S app -G app \
    && chown -R app:app /app

USER app
EXPOSE 3000

CMD ["node", "server.js"]