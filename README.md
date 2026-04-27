# Brimble Deployment Pipeline (Take-Home Task)

This repository contains the solution for the Fullstack / Infra Engineer contract position take-home task at Brimble.

## Features Met

- **End-to-end Docker Compose**: A single `docker-compose.yml` orchestrates the Frontend, Backend, Caddy (as the single ingress controller via `caddy-docker-proxy`), and a BuildKit daemon for Railpack.
- **Dynamic Caddy Ingress**: Uses Docker labels and Caddy Proxy to listen to Docker events and automatically map newly spun images (e.g., `app-xxx.localhost`) natively without manual API restarts.
- **Log Streaming**: Backend pipes standard output from `railpack build` and `docker run` natively to the Frontend using Server Sent Events (SSE).
- **Railpack Builds**: Uses the `railpack` CLI to compile images dynamically inside the Docker context for containerized user workloads.

## Project Structure (Inspired by loanbackend)

```text
├── backend/ # Express + better-sqlite3 API orchestration core.
│   ├── src/
│   │   ├── config/db.ts
│   │   ├── routes/deployments.routes.ts
│   │   └── services/pipeline.service.ts
├── frontend/ # Vite + TanStack Router + React-Query UI dashboard
│   ├── src/
│   │   ├── App.tsx
│   │   └── main.tsx
├── docker-compose.yml # Main entrypoint orchestrating backend, frontend, buildkit, and caddy
└── sample-app/ # An example Node.js template for testing the build pipeline locally
```

## Quick Start

1. Install Docker Desktop or Docker Engine.
2. Ensure you have the `docker-compose` CLI.
3. Bring up the stack:

```bash
docker compose up --build
```

4. Navigate to `http://localhost`. The application supports `brimble.localhost`, but `localhost` naturally hits the frontend, and `/api/*` proxies cleanly to the backend container.
5. In the UI dashboard:
   - For a Git URL, you can try this test repo directly or point to your own simple GitHub app.
   - For an uploaded project: ZIP up the `sample-app`, ensuring `.git` and `node_modules` are excluded, and upload it via the UI form.

## Architecture Notes

### Why lucaslorentz/caddy-docker-proxy?
Rather than having the `backend` dynamically parse and string-replace a static `Caddyfile`, we drop `caddy-docker-proxy` into the stack and mount `/var/run/docker.sock`. By simply attaching labels (`caddy=app-xyz.localhost`, `caddy.reverse_proxy={{upstreams}}`) directly onto the Docker workload spawned by the backend, Caddy hot-swaps active routes natively without API calls or process restarts.

### Log Streaming Architecture
The `backend` spawns native Node `child_process` and emits lines to a shared Node `EventEmitter`. The `deployments.routes.ts` `/logs` endpoint opens a chunked HTTP request formatted with 'text/event-stream' (SSE). The frontend connects using `EventSource`. This fulfills the requirement for strict streaming architecture over basic polling.

### Considerations with More Time

1. **Build Cache Optimization**: Right now, every Railpack deployment is a clean cache sweep. Passing the `--cache-key` and configuring an external volume mapped to BuildKit would drastically speed up redeployments.
2. **Nomad Integration Engine**: Because Brimble uses Nomad, it would make sense to move out from strict Docker `run` commands into submitting a parametrized HCL `.nomad` configuration to the Job API instead.
3. **Graceful Zero-Downtime rollouts**: Use Blue/Green deployment tracking in the DB. Stand up the newly built container alongside the old one. Do a health-check before updating Caddy. Stop the old image gracefully upon `SIGTERM`.
