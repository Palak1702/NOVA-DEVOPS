"""NOVA's constrained recovery worker for an isolated demo service only."""
import logging
import os
import time

import docker
import requests

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
API_URL = os.getenv("API_URL", "http://api:8000")
ALLOWED = set(filter(None, os.getenv("ALLOWED_SERVICES", "demo-app").split(",")))
INTERVAL = int(os.getenv("WATCHDOG_INTERVAL_SECONDS", "10"))
THRESHOLD = int(os.getenv("WATCHDOG_FAILURE_THRESHOLD", "2"))
COOLDOWN = int(os.getenv("WATCHDOG_COOLDOWN_SECONDS", "60"))
RECOVERY_ENABLED = os.getenv("RECOVERY_ENABLED", "true").lower() == "true"
TARGET_CONTAINER = os.getenv("TARGET_CONTAINER", "nova-demo-app-1")
client = docker.from_env()

def report(payload):
    try:
        response = requests.post(f"{API_URL}/api/incidents", json=payload, timeout=5)
        response.raise_for_status()
        return response.json()
    except requests.RequestException as exc:
        logging.error("incident reporting failed: %s", exc)
        return None

def healthy(service):
    try:
        c = client.containers.get(TARGET_CONTAINER)
        return c.status == "running" and c.attrs["State"].get("Health", {}).get("Status", "healthy") in {"healthy", "starting"}
    except docker.errors.DockerException as exc:
        logging.error("cannot inspect %s: %s", TARGET_CONTAINER, exc)
        return False

def recover(service):
    if not RECOVERY_ENABLED:
        raise PermissionError("automated recovery is disabled")
    if service not in ALLOWED:
        raise PermissionError("service is not allowlisted")
    client.containers.get(TARGET_CONTAINER).restart(timeout=10)

def verify_recovery(service, timeout_seconds=30):
    deadline = time.monotonic() + timeout_seconds
    while time.monotonic() < deadline:
        if healthy(service):
            return True
        time.sleep(2)
    return False

failures = 0
last_recovery = 0.0
while True:
    service = "demo-app"
    ok = healthy(service)
    failures = 0 if ok else failures + 1
    if failures >= THRESHOLD and time.monotonic() - last_recovery >= COOLDOWN:
        incident = report({"service": service, "failure_type": "health_check_failure", "attempts": 1, "detail": "Watchdog failure threshold exceeded"})
        try:
            recovery_started = time.monotonic()
            recover(service)
            last_recovery = recovery_started
            if not verify_recovery(service):
                raise RuntimeError("service did not become healthy before recovery timeout")
            logging.warning("recovered allowlisted service %s", service)
            if incident:
                requests.post(f"{API_URL}/api/incidents/{incident['id']}/recover", timeout=5).raise_for_status()
        except (docker.errors.DockerException, requests.RequestException, RuntimeError, PermissionError) as exc:
            logging.exception("recovery failed: %s", exc)
        failures = 0
    time.sleep(INTERVAL)
