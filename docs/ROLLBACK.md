# Local deployment and automatic rollback

NOVA can demonstrate a bounded versioned deployment flow for the API service only. It builds a local image tagged `nova-api:<version>`, recreates the API container, waits for its Docker health check, and records the outcome in the dashboard deployment history.

Run these commands from the repository root. Use `sudo` if Docker requires it on your machine.

```bash
./scripts/deploy.sh v1 false
./scripts/deploy.sh v2 true
```

The first command establishes a verified `v1` release. The second command deliberately makes `/health` return HTTP 503. NOVA waits up to 90 seconds, records `v2` as failed, restores `v1`, verifies its health, and records the rollback. Open the dashboard at `http://localhost:8080` and inspect the deployment history.

To manually restore a locally built version:

```bash
./scripts/rollback.sh v1
```

This mechanism is deliberately limited:

- It updates only the API image on one local Docker Compose host.
- It depends on local images; it does not pull registry images or perform multi-host rollouts.
- The injected health failure is a test feature controlled only by the command above; it is not a real application failure detector.
