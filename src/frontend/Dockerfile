FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-fund
COPY . .
# Empty: the page and the API have the same address. The mock is only for development.
ENV VITE_API_URL="" VITE_USE_MOCK=false
RUN npm run build && rm dist/mockServiceWorker.js

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist /srv
