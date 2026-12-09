FROM node:24.12.0-alpine3.23@sha256:c921b97d4b74f51744057454b306b418cf693865e73b8100559189605f6955b8
# Use the same Node runtime for local builds and Supervisor builds.
RUN ["/usr/local/bin/node", "-e", "require('node:sqlite')"]
WORKDIR /app
COPY package.json package-lock.json ./
COPY settings.js db.js auth.js missions.js providers.js server.js recover.js run.sh ./
COPY public/ public/
ENV LIFEFLOW_DATA=/data NODE_ENV=production
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD /usr/local/bin/node -e "const {existsSync}=require('node:fs');const port=process.env.LIFEFLOW_INGRESS_PORT||(existsSync('/data/options.json')?'8099':process.env.LIFEFLOW_PORT||'8100');fetch('http://127.0.0.1:'+port+(port==='8099'?'':new URL(process.env.LIFEFLOW_PUBLIC_URL||'http://localhost').pathname.replace(/\\/$/,''))+'/health').then(r=>{if(!r.ok)process.exit(1)},()=>process.exit(1))"
ENTRYPOINT ["/app/run.sh"]
