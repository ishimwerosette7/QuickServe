# QuickServe – Online Service Request Management System

QuickServe is a small web application for an organisation's IT support desk.
Users can submit IT support requests and staff can view requests and update their status.

## Stack
- Frontend: HTML, CSS, vanilla JavaScript
- Backend: Node.js and Express
- Database: PostgreSQL
- Containers: Docker and Docker Compose
- Orchestration: Kubernetes manifests in `k8s/`

## Run locally with Docker Compose
1. Copy `.env.example` to `.env`.
2. Set a strong `DB_PASSWORD` in `.env` (do not share or commit it).
3. Run `docker compose up --build -d`.
4. Open http://localhost:3000
5. Check health: `curl http://localhost:3000/health`

Stop with `docker compose down`. To also remove stored database data, use
`docker compose down -v` (this permanently deletes the local database volume).

## Important
This is a practical learning project. Run the commands on your own computer and
keep real outputs/screenshots as evidence. Never commit `.env` or real credentials.
## DevOps Implementation

QuickServe is deployed using Docker Compose with a Node.js application
and PostgreSQL database.

### Deployment verification

- Application endpoint: http://localhost:3000
- Health endpoint: http://localhost:3000/health
- Application container: quickserve:1.0
- Database image: postgres:16-alpine
