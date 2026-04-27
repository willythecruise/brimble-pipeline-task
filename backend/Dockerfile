FROM node:20-bookworm

# Install Build Dependencies
RUN apt-get update && apt-get install -y build-essential python3 && rm -rf /var/lib/apt/lists/*

# Install Docker CLI
RUN curl -fsSL https://get.docker.com -o get-docker.sh && sh get-docker.sh

# Install Railpack CLI properly matching architecture
RUN ARCH=$(uname -m) && \
    if [ "$ARCH" = "aarch64" ]; then RARCH="arm64"; else RARCH="x86_64"; fi && \
    curl -fsSL --retry 5 --retry-delay 5 \
    https://github.com/railwayapp/railpack/releases/download/v0.23.0/railpack-v0.23.0-${RARCH}-unknown-linux-musl.tar.gz | tar xz -C /usr/local/bin

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Build the app
COPY . .
RUN npm run build

# Start the application
CMD ["npm", "start"]
