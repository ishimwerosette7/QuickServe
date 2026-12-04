# Scenario and Planning

## Business background
A college or medium-sized organisation depends on computers, printers, software and
internet connectivity for daily work. Staff need a clear way to report IT problems.

## Problem statement
Requests are often reported verbally or through informal messages. They can be
forgotten, duplicated or difficult to track. Requesters may not know whether work
has started or finished.

## Proposed solution
QuickServe is a browser-based IT service request system. A requester submits their
name, email, category and problem description. Support staff can view requests and
update each request through Pending, In Progress and Completed statuses.

## Objectives
1. Provide one place to submit IT support requests.
2. Store requests in a PostgreSQL database.
3. Display submitted requests to support staff.
4. Provide a health endpoint for operational monitoring.
5. Package the application with Docker and deploy it with Kubernetes.

## Infrastructure
- Ubuntu Linux environment (WSL2 for this practical)
- Git and a Git hosting account
- Docker Engine/Desktop with Docker Compose
- Kubernetes cluster such as Minikube
- Node.js application container
- PostgreSQL database container with persistent storage

## Architecture
Browser -> HTML/CSS/JavaScript frontend -> Express REST API -> PostgreSQL
Docker Compose runs the app and database for local container testing.
Kubernetes runs the database and two application replicas behind a Service.

## Network plan
- Application inside container: TCP 3000
- Host published application port: TCP 3000
- PostgreSQL internal port: TCP 5432 (not published to the host)
- Kubernetes application Service: TCP 3000, NodePort 30080
- Kubernetes database Service: ClusterIP TCP 5432
