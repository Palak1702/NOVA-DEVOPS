# NOVA — Cloud-Native Self-Healing DevOps Platform

NOVA is a production-inspired portfolio platform that turns operational signals into safe, auditable recovery actions. It is deliberately built with Docker Compose—not Kubernetes—to keep the system understandable and deployable on one EC2 instance.

## What works today

- FastAPI API with health, Prometheus metrics, incidents, and experiment records backed by PostgreSQL.
- React operations dashboard served through Nginx.
- Prometheus and provisioned Grafana dashboard with real request-rate and latency metrics.
- Watchdog that observes only the isolated `demo-app`, applies failure thresholds and cooldowns, and records recovery incidents.
- Bounded ChaosLab interface: unsafe targets and unknown experiment types are rejected by the API.
- CI tests and security workflow for Gitleaks, Trivy, Bandit, and pip-audit.
- Terraform baseline for a small EC2 deployment with only HTTP, HTTPS, and owner-restricted SSH exposed.

## Quick start

```bash
cp .env.example .env
docker compose up --build -d
./scripts/health-check.sh
```

Open [http://localhost:8080](http://localhost:8080). Grafana is available only locally at [http://localhost:3001](http://localhost:3001), with the password in `.env` (default: `admin`). Prometheus is similarly local-only on port 9090.

> Install Docker Compose v2 first. `docker compose version` must succeed before starting NOVA.

## Safe recovery demonstration

NOVA’s recovery target is an intentionally isolated Nginx demo container. It must never be pointed at host services or production containers.

```bash
make chaos
docker compose logs -f watchdog
curl http://localhost:8080/api/incidents
```

The watchdog requires two consecutive failures, waits for its cooldown before another recovery, restarts only `demo-app`, verifies that recovery, and records the incident. Docker socket access is given only to the private watchdog/ChaosLab containers; the browser and API have no Docker socket access. For a production deployment, replace direct socket access with a dedicated least-privilege recovery API/proxy and separate host. Follow the detailed [demo runbook](docs/DEMO.md) before recording screenshots or a video.

## Local versioned deployment and rollback

The API can be rebuilt as a local versioned image, health-checked, and automatically rolled back to the last verified version. This is intentionally a local Compose demonstration, not a production release system. See the [rollback runbook](docs/ROLLBACK.md).

## Testing

```bash
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
pytest -q
```

## CI/CD configuration

Set `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` as GitHub Actions repository secrets. Pushes and PRs run unit/build checks and security scans. A push to `main` builds and publishes the API with the immutable Git commit SHA tag. The deploy workflow is intentionally left without a host credential: add a protected environment and SSH/SSM deployment after provisioning EC2; do not store EC2 keys in the repository.

Findings that fail the pipeline: any Gitleaks secret, any HIGH/CRITICAL Trivy dependency/image finding, Bandit medium/high findings, and pip-audit vulnerabilities.

## AWS provisioning

From `infrastructure/terraform`, create a `terraform.tfvars` file (never commit it):

```hcl
key_name         = "your-ec2-keypair"
allowed_ssh_cidr = "YOUR.PUBLIC.IP/32"
ami_id           = "ami-REPLACE-WITH-UBUNTU-24-04-IN-ap-south-1"
```

Then run `terraform init`, `terraform plan`, and after reviewing the plan, `terraform apply`. A `t3.small` can incur EC2, EBS, and data-transfer charges. Destroy the environment when not demonstrating it.

## Architecture

```text
Browser → Nginx → React / FastAPI → PostgreSQL
                           └──────→ Prometheus → Grafana
Watchdog → demo-app health + restricted recovery → incident API
ChaosLab → isolated demo-app only → incident/experiment API
GitHub Actions → tests + scans → versioned Docker Hub images
Terraform → EC2 + restrictive security group
```

## Resume-ready description

Built NOVA, a Docker Compose–based reliability platform with a React/FastAPI/PostgreSQL control plane, Prometheus/Grafana observability, policy-limited automated recovery, auditable chaos experiments, and security-gated GitHub Actions CI/CD. Provisioned secure EC2 infrastructure with Terraform and private monitoring/data services.

## Known limitations

- CPU, latency, and database interruption are validated API experiment records; their host-level injectors are intentionally not included because they require privileged network/host access. Add them only inside a disposable lab VM with explicit limits.
- Authentication and multi-user authorization are not yet implemented; do not publicly expose the dashboard before adding an identity provider or authenticated reverse proxy.
- HTTPS requires a domain, certificate strategy, and deployment environment; Nginx is HTTP-only locally.
