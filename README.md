<div align="center">

<img src="https://raw.githubusercontent.com/Palak1702/NOVA-DEVOPS/main/docs/assets/nova-logo.svg" width="520" alt="NOVA — Reliability Control Plane"/>

# NOVA

### Cloud-native self-healing DevOps & reliability platform

**Observe the signal · Contain the blast radius · Recover with evidence**

<br/>

![Status](https://img.shields.io/badge/STATUS-LOCAL%20DEMO%20READY-E97961?style=for-the-badge&labelColor=171717)
![Recovery](https://img.shields.io/badge/RECOVERY-POLICY--LIMITED-6FC391?style=for-the-badge&labelColor=171717)
![Observability](https://img.shields.io/badge/OBSERVABILITY-PROMETHEUS%20%2B%20GRAFANA-8DA7E8?style=for-the-badge&labelColor=171717)
[![CI](https://github.com/Palak1702/NOVA-DEVOPS/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Palak1702/NOVA-DEVOPS/actions/workflows/ci.yml)

![Docker Compose](https://img.shields.io/badge/Docker%20Compose-Local%20stack-252525?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-Control%20plane-252525?style=flat-square)
![React](https://img.shields.io/badge/React-Operations%20UI-252525?style=flat-square)
![Terraform](https://img.shields.io/badge/Terraform-Infrastructure%20baseline-252525?style=flat-square)

<br/>

**[The idea](#-the-idea) · [Features](#-what-nova-does) · [Demo flow](#-the-demo-journey) · [Architecture](#-how-it-works) · [Quick start](#-run-it-locally) · [Scope](#-current-scope)**

</div>

---

## 💡 The idea

Most portfolio projects can display service health. NOVA demonstrates what happens after health changes.

**NOVA** is a local, Docker Compose–based DevOps and SRE platform that brings an operations dashboard, Prometheus/Grafana monitoring, a policy-limited watchdog, bounded chaos testing, versioned API deployments, and verified rollback into one demonstrable system.

The platform intentionally uses an isolated Nginx `demo-app` as its only automated recovery target. A container failure can be injected through ChaosLab; the watchdog observes the failure, waits for its configured threshold/cooldown, restarts the allowlisted target, verifies health, and stores incident evidence.

> **The boundary is deliberate:** NOVA is a local reliability lab, not a production orchestrator. The browser and API never receive Docker socket access. Only the private watchdog and explicit ChaosLab runner can act on the isolated demo container.

## ✨ What NOVA does

| Capability | What it demonstrates |
|---|---|
| 🖥️ **Cinematic operations UI** | An original Canvas-powered landing page leads into a responsive React command center for live services, releases, incidents, ChaosLab, Terraform, and observability. |
| 📡 **Prometheus telemetry** | FastAPI emits request counters, latency histograms, API uptime, incident, recovery, deployment, and experiment metrics. |
| 📊 **Grafana reliability dashboard** | Provisioned dashboard for availability, error rate, request volume, P50/P95/P99 latency, incidents, recovery duration, deployment outcomes, and ChaosLab results. |
| 🛡️ **Policy-limited watchdog** | Watches only `nova-demo-app-1`; uses failure thresholds and a cooldown before recovery is allowed. |
| 🧪 **Bounded ChaosLab** | `make chaos` stops only the demo target; `make chaos-error` injects five authorized API 503 responses. Both record evidence without host-level stress. |
| 🔄 **Versioned local rollback** | Rebuilds the API as a local image tag, health-checks it, records the result, and restores the last verified version on failure. |
| 🏗️ **Terraform baseline** | Includes a small, reviewable EC2/security-group plan and a read-only Infrastructure-as-Code view in NOVA. |
| 🚨 **SLO alerting** | Prometheus evaluates a two-minute 5xx availability-burn alert and routes it to the local Alertmanager. |
| 🔐 **Security-aware defaults** | Monitoring ports are loopback-only, sign-up is disabled in Grafana, recovery is allowlisted, and example credentials are non-default local-only values. |

## 🎬 The demo journey

```mermaid
flowchart LR
    A[Open NOVA command center] --> B[Observe API metrics and service fabric]
    B --> C[Run bounded ChaosLab experiment]
    C --> D[Stop isolated demo-app]
    D --> E[Watchdog reaches failure threshold]
    E --> F[Allowlisted container restart]
    F --> G[Health verification]
    G --> H[Incident and experiment evidence]
    H --> I[Grafana reliability dashboard]

    style A fill:#2b2423,color:#fff,stroke:#e97961
    style C fill:#3b2b25,color:#fff,stroke:#e97961
    style F fill:#193327,color:#fff,stroke:#6fc391
    style G fill:#193327,color:#fff,stroke:#6fc391
    style I fill:#202a42,color:#fff,stroke:#8da7e8
```

### Versioned release and rollback flow

```mermaid
flowchart LR
    A[Build nova-api:v1] --> B[Deploy API release]
    B --> C{Docker health check passes?}
    C -- Yes --> D[Record succeeded deployment]
    C -- No --> E[Record failed deployment]
    E --> F[Restore last verified API tag]
    F --> G[Verify rollback health]
    G --> H[Record rolled_back evidence]

    style D fill:#193327,color:#fff,stroke:#6fc391
    style E fill:#3b2427,color:#fff,stroke:#ed8b85
    style H fill:#202a42,color:#fff,stroke:#8da7e8
```

### What you can verify live

- Stop the demo service with `make chaos` and observe watchdog recovery logs.
- Inspect incident, experiment, deployment, and rollback records in NOVA.
- View API health, request traffic, latency percentiles, and recovery evidence in Grafana.
- Run a good release followed by an intentionally unhealthy release to demonstrate automatic rollback.

## 📈 Measured recovery evidence

The live Grafana capture below records a **225 ms** recovery-duration sample after a controlled `demo-app` failure. This is an observed result from the local Docker Compose lab—not a production SLO or a universal MTTR claim. The watchdog now requires Docker's `healthy` state before marking recovery complete.

## 🖼️ A look inside

<div align="center">

![Live NOVA command center showing service health, request telemetry, incidents, and recovery status](docs/assets/nova-command-center.jpg)

<br/><br/>

![Live Grafana reliability dashboard showing availability, error rate, latency, experiment outcomes, recovery duration, and API target state](docs/assets/nova-grafana-live.jpg)

</div>

## 🧩 How it works

```mermaid
flowchart TD
    USER[Browser] --> NGINX[Nginx gateway]
    NGINX --> UI[React command center]
    NGINX --> API[FastAPI control plane]
    API --> DB[(PostgreSQL)]
    API --> METRICS[/Prometheus metrics/]
    METRICS --> PROM[Prometheus]
    PROM --> GRAFANA[Grafana dashboard]
    PROM --> ALERTS[Alertmanager]
    WATCHDOG[Private watchdog] --> DEMO[Isolated demo-app]
    WATCHDOG --> API
    CHAOS[ChaosLab runner] --> DEMO
    CHAOS --> API
    TERRAFORM[Terraform configuration] --> AWSPLAN[Reviewable AWS baseline]

    style API fill:#382725,color:#fff,stroke:#e97961
    style DB fill:#252525,color:#fff,stroke:#e97961
    style PROM fill:#202a42,color:#fff,stroke:#8da7e8
    style GRAFANA fill:#202a42,color:#fff,stroke:#8da7e8
    style WATCHDOG fill:#193327,color:#fff,stroke:#6fc391
    style CHAOS fill:#3b2b25,color:#fff,stroke:#e97961
```

### Recovery policy

| Condition | NOVA behaviour |
|---|---|
| API or browser access | Read-only operational data; no Docker socket access. |
| `demo-app` is healthy | Watchdog observes and takes no action. |
| Consecutive health failures reach threshold | A recovery incident is recorded and the allowlisted target is restarted. |
| Recovery cooldown is active | The watchdog waits rather than repeatedly restarting the service. |
| Target is not allowlisted | Recovery is denied. |
| ChaosLab tries an unsupported experiment | API rejects it as unsafe. |
| Release health check fails | The last verified local API image is restored when available. |

## 🛠️ Technology stack

| Layer | Technology |
|---|---|
| Landing & dashboard | React · Vite · Canvas API · responsive CSS |
| Gateway | Nginx |
| Control plane | Python · FastAPI · SQLAlchemy |
| Persistence | PostgreSQL 16 |
| Metrics | Prometheus client · Prometheus |
| Visualization | Grafana with provisioned dashboard and datasource |
| Reliability automation | Python watchdog · Docker SDK |
| Chaos testing | Isolated Compose profile · bounded Docker action |
| Local delivery | Docker Compose · health checks · versioned local images |
| Infrastructure baseline | Terraform · AWS provider configuration |
| CI/security configuration | GitHub Actions · Gitleaks · Trivy · Bandit · pip-audit |

## 🚀 Run it locally

### Requirements

- Docker Engine and Docker Compose v2
- Linux/macOS shell, or a compatible terminal
- Docker permission for your current user; otherwise prefix Docker commands with `sudo`

```bash
git clone https://github.com/Palak1702/NOVA-DEVOPS.git
cd NOVA-DEVOPS
cp .env.example .env
docker compose up --build -d
```

If your Docker socket requires administrator access:

```bash
sudo docker compose up --build -d
```

Open these local services:

| Service | URL | Purpose |
|---|---|---|
| NOVA | http://localhost:8080 | Landing page and command center |
| Grafana | http://localhost:3001 | Reliability dashboard |
| Prometheus | http://localhost:9090 | Metrics query interface |
| Alertmanager | http://localhost:9093 | Local alert routing and alert status |

Grafana uses username `admin` and the `GRAFANA_ADMIN_PASSWORD` value from `.env`. The checked-in example supplies a non-default local-only value; change it before sharing your environment file.

### Run the recovery demonstration

```bash
sudo make chaos
sudo docker compose logs --since 5m watchdog
```

Expected watchdog evidence:

```text
WARNING recovered allowlisted service demo-app
```

### Run the bounded HTTP error experiment

```bash
sudo make chaos-error
```

This runner sends exactly five token-authorized 503 requests to a dedicated API endpoint. It does not stop containers, consume host resources, or open the Docker socket to the API.

### Run the rollback demonstration

```bash
sudo ./scripts/deploy.sh v1 false
sudo ./scripts/deploy.sh v2 true
```

The second command injects a documented health-check failure. NOVA records the failed `v2` release, restores `v1`, verifies its health, and writes rollback evidence. Read the full [rollback runbook](docs/ROLLBACK.md).

### View observability

1. Open NOVA at http://localhost:8080.
2. Select **Enter command center**.
3. Select **Observability** to embed the local Grafana dashboard.
4. Or open Grafana directly at http://localhost:3001/d/nova-overview/nova-reliability-command-center.

## ✅ Tests and checks

```bash
# Backend unit tests
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
pytest -q

# Compose configuration
cd ..
docker compose config -q

# Terraform static checks (no cloud account or apply required)
cd infrastructure/terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
```

The CI workflow runs backend tests, a frontend production build, and Terraform formatting/validation. Separate workflows provide secret scanning, dependency scanning, Python static analysis, and container vulnerability scanning. The CI badge at the top links to the latest workflow history.

## 📂 Project structure

```text
NOVA-DEVOPS/
├── .github/workflows/             # CI, security, and deployment workflow definitions
├── backend/                       # FastAPI control plane and PostgreSQL models
│   ├── app/main.py                # API, operational records, and Prometheus metrics
│   └── tests/                     # Backend tests
├── chaoslab/                      # Explicit, bounded demo-app failure runner
├── database/                      # PostgreSQL schema initialization
├── docs/                          # Demo and rollback runbooks
├── frontend/                      # React landing page and NOVA command center
├── infrastructure/terraform/      # Reviewable AWS Terraform baseline
├── monitoring/                    # Prometheus rules, Alertmanager, and provisioned Grafana dashboard
├── nginx/                         # Local reverse-proxy configuration
├── scripts/                       # Health check, deployment, and rollback scripts
├── watchdog/                      # Allowlisted recovery worker
├── docker-compose.yml             # Local platform definition
├── Makefile                       # Common local operations
└── README.md
```

## 🧭 Current scope

NOVA is a working local portfolio platform designed to make reliability engineering visible and demonstrable.

- Automated recovery is intentionally limited to the isolated `demo-app` container.
- ChaosLab implements the container-stop experiment; CPU, network latency, and database interruption injectors are not included because they require broader host privileges.
- Grafana exposes real API, incident, recovery, deployment, and experiment telemetry. Container CPU, memory, and restart metrics require an additional exporter such as cAdvisor.
- Terraform is a reviewable baseline only. It does not run from the NOVA UI, and it must be reviewed before any manual cloud apply.
- Authentication, multi-user roles, public HTTPS, and an external alerting provider are future enhancements; do not expose the local dashboard publicly without adding them.
