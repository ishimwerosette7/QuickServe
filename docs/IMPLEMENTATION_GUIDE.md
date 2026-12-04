# Implementation Guide

Follow the steps in order and save your own terminal outputs/screenshots.

## 1. Environment and project
Run `whoami`, `hostname`, `lsb_release -a`, `pwd`, and `find . -maxdepth 3 -type f`.

## 2. Linux administration
Review `scripts/linux_setup.sh` before running it. Then run:
`chmod +x scripts/*.sh`
`./scripts/linux_setup.sh`
Also inspect ownership and permissions with `id quickserve` and `stat`.

## 3. Networking
Run `bash scripts/network_check.sh`. After Docker starts, verify port 3000 with
`ss -lntp | grep ':3000'` and test `curl http://localhost:3000/health`.

## 4. Git
Initialise Git, commit the working baseline, create a feature branch, make a small
documented change, commit it and merge the branch. Inspect `git log --oneline --graph --all`.

## 5. Docker
Copy `.env.example` to `.env`, set a strong private password, run `chmod 600 .env`,
validate with `docker compose config`, then run `docker compose up --build -d`.
Inspect `docker compose ps`, logs and health endpoint.

## 6. Kubernetes
Check cluster availability before applying manifests. Create a Kubernetes Secret
from a private password; do not commit a real Secret. Apply the database and app
manifests, verify Pods/Services, and scale the app Deployment.

## 7. Testing
Test health, create a request through the UI/API, list requests, and record observed
response times. Keep actual outputs and screenshots for the report.

Do not claim a step passed until its command output confirms it.
