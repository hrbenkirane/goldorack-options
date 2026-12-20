# GoldorackOptions as a container image: Node, the MongoDB driver and the source files.
#   build:  docker compose build
#   start:  docker compose up -d        (restarts by itself, see docker-compose.yml)
FROM node:24-alpine

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8791

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY server.js ./
COPY lib ./lib
COPY public ./public

# data/ holds the settings and the signal record; it is mounted from the computer so it survives a new image
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
VOLUME /app/data
EXPOSE 8791

HEALTHCHECK --interval=1m --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8791)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
