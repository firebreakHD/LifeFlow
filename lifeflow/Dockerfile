FROM node:24.12.0-alpine3.23@sha256:c921b97d4b74f51744057454b306b418cf693865e73b8100559189605f6955b8
# Use the same Node runtime for local builds and Supervisor builds.
RUN ["/usr/local/bin/node", "-e", "require('node:sqlite')"]
WORKDIR /app
COPY package.json package-lock.json ./
COPY settings.js db.js auth.js missions.js mission-time.js notifications.js push.js providers.js server.js healthcheck.js recover.js run.sh ./
COPY public/ public/
COPY vendor/ vendor/
ENV LIFEFLOW_DATA=/data NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["/usr/local/bin/node", "/app/healthcheck.js"]
ENTRYPOINT ["/app/run.sh"]
