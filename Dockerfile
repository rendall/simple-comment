FROM node:24.23.0-bookworm-slim AS build
WORKDIR /app
COPY package.json yarn.lock ./
# The optional Netlify CLI is for local development. Keep platform packages
# (Rollup, esbuild) and use only locked dependencies, without install scripts.
# A private registry CA may be supplied for this step only.
RUN --mount=type=secret,id=registry_ca \
    if [ -s /run/secrets/registry_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/registry_ca; fi \
 && node -e "const p=require('./package.json'); delete p.optionalDependencies['netlify-cli']; require('node:fs').writeFileSync('package.json', JSON.stringify(p))" \
 && yarn install --frozen-lockfile --production=false --ignore-scripts --non-interactive
COPY . .
RUN yarn run build:standalone

FROM node:24.23.0-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/standalone/build/server.cjs* ./
COPY --from=build --chown=node:node /app/standalone/build/dist/index.html /app/standalone/build/dist/favicon.ico /app/standalone/build/dist/robots.txt ./dist/
COPY --from=build --chown=node:node /app/standalone/build/dist/font/ ./dist/font/
COPY --from=build --chown=node:node /app/standalone/build/dist/img/simple-comment-logo.svg ./dist/img/
COPY --from=build --chown=node:node /app/standalone/build/dist/css/simple-comment-style.css ./dist/css/
COPY --from=build --chown=node:node /app/standalone/build/dist/js/*.js ./dist/js/
COPY --from=build --chown=node:node /app/standalone/build/dist/assets/*.js ./dist/assets/
USER node
EXPOSE 3000
CMD ["node", "server.cjs"]
