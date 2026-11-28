# The frontend for `docker compose up` (local runs only; Vercel builds the site itself):
# the same static export Vercel serves, pointed at the local API.
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build && npm install -g serve@14.2.4
EXPOSE 3000
CMD ["serve", "out", "--listen", "3000", "--no-clipboard"]
