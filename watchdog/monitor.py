"""NOVA's constrained recovery worker. It can restart only explicitly allowlisted services."""
import logging, os, time
import docker, requests

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
API_URL = os.getenv("API_URL", "http://api:8000")
ALLOWED = set(filter(None, os.getenv("ALLOWED_SERVICES", "demo-app").split(",")))
INTERVAL = int(os.getenv("WATCHDOG_INTERVAL_SECONDS", "10")); THRESHOLD = int(os.getenv("WATCHDOG_FAILURE_THRESHOLD", "2")); COOLDOWN = int(os.getenv("WATCHDOG_COOLDOWN_SECONDS", "60"))
client = docker.from_env(); failures = 0; last_recovery = 0.0

def report(payload):
    try: return requests.post(f"{API_URL}/api/incidents", json=payload, timeout=5).json()
    except requests.RequestException as exc: logging.error("incident reporting failed: %s", exc); return None
def healthy(service):
    try:
        c = client.containers.get(f"nova-{service}-1")
        return c.status == "running" and c.attrs["State"].get("Health", {}).get("Status", "healthy") in {"healthy", "starting"}
    except docker.errors.NotFound: return False
def recover(service):
    if service not in ALLOWED: raise PermissionError("service is not allowlisted")
    client.containers.get(f"nova-{service}-1").restart(timeout=10)
while True:
    service = "demo-app"; ok = healthy(service); failures = 0 if ok else failures + 1
    if failures >= THRESHOLD and time.monotonic() - last_recovery >= COOLDOWN:
        incident = report({"service":service,"failure_type":"health_check_failure","attempts":1,"detail":"Watchdog threshold exceeded"})
        try:
            recover(service); last_recovery=time.monotonic(); logging.warning("restarted allowlisted %s",service)
            if incident: requests.post(f"{API_URL}/api/incidents/{incident['id']}/recover", timeout=5)
        except Exception as exc: logging.exception("recovery failed: %s",exc)
        failures=0
    time.sleep(INTERVAL)
