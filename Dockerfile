# Lightweight Node.js 22 base image built on Alpine Linux
FROM node:22-alpine

# Set the working directory inside the container
WORKDIR /app

# Copy package manifests first so npm ci stays cached when only source code changes
COPY package*.json ./

# Install exact dependencies from package-lock.json without devDependencies
RUN npm ci --omit=dev

# Copy application source code into /app/src
COPY src ./src

# Default command to start the API gateway (can be overridden for other services)
CMD ["node", "src/gateway/server.js"]
