# Stage 1: Build the client assets and compile the server bundle
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY package*.json ./

# Install all dependencies (including devDependencies for building)
RUN npm ci

# Copy the rest of the source files
COPY . .

# Run the production build (produces static assets and compiled dist/server.cjs)
RUN npm run build

# Stage 2: Production runtime image
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy dependency manifests
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# Copy only the compiled build files from the builder stage
COPY --from=builder /app/dist ./dist

# Expose the standard container routing port
EXPOSE 3000

# Run the compiled production server
CMD ["node", "dist/server.cjs"]
