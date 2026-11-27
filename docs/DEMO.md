# NOVA demonstration runbook

Use this runbook to produce truthful portfolio screenshots and a 2–3 minute demo.

## 1. Start and verify the platform

```bash
docker compose up --build -d
docker compose ps
docker compose logs --tail=30 watchdog
```

Expected: `api`, `postgres`, and `demo-app` are healthy; `watchdog` stays running without Docker socket permission errors.

Open `http://localhost:8080` and capture the Overview and Deployments tabs.

## 2. Demonstrate controlled recovery

The target is the isolated `nova-demo-app-1` container. Do not substitute another container name.

```bash
docker stop nova-demo-app-1
docker compose logs -f watchdog
```

With the default configuration, the watchdog observes two failed checks at 10-second intervals, then restarts only the allowlisted demo container. It verifies health before resolving the incident.

In a second terminal, verify the outcome:

```bash
docker compose ps
docker compose exec api python -c "import urllib.request; print(urllib.request.urlopen('http://localhost:8000/api/incidents').read().decode())"
```

Capture the resulting incident from the Incidents tab and open its Recovery Audit drawer.

## 3. Capture monitoring evidence

Open Grafana at `http://localhost:3001` and generate a few dashboard refreshes. Capture the NOVA Overview dashboard showing request rate and P95 latency.

## 4. Video outline

1. Introduce the architecture and running Compose services (20 seconds).
2. Show the NOVA Overview dashboard and metrics (30 seconds).
3. Stop only `nova-demo-app-1` and show the watchdog logs (40 seconds).
4. Show the recovered service and incident audit record (30 seconds).
5. Show the GitHub Actions workflows and public repository (20 seconds).

## Honest claims

Only claim recovery as demonstrated after this run completes. The CPU, latency, and database experiments are queue records unless their dedicated, isolated injectors are added and tested.
