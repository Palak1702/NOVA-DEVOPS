"""Run an explicit, bounded container-crash experiment against NOVA's demo app."""
import os
import sys
import time

import docker
import requests

API_URL = os.getenv("API_URL", "http://api:8000")
TARGET_CONTAINER = os.getenv("TARGET_CONTAINER", "nova-demo-app-1")
# This must cover watchdog cooldown (60s by default), consecutive failed
# probes, restart time, and the target health-check warm-up.
RECOVERY_TIMEOUT_SECONDS = int(os.getenv("CHAOS_RECOVERY_TIMEOUT_SECONDS", "120"))

def create_experiment():
    response = requests.post(
        f"{API_URL}/api/experiments",
        json={"failure_type": "stop_demo", "source": "chaoslab"},
        timeout=10,
    )
    response.raise_for_status()
    return response.json()

def complete_experiment(experiment_id, status, detail):
    response = requests.post(
        f"{API_URL}/api/experiments/{experiment_id}/complete",
        json={"status": status, "detail": detail},
        timeout=10,
    )
    response.raise_for_status()

def is_healthy(container):
    container.reload()
    health = container.attrs["State"].get("Health", {}).get("Status")
    return container.status == "running" and health == "healthy"

def wait_for_recovery(client):
    deadline = time.monotonic() + RECOVERY_TIMEOUT_SECONDS
    while time.monotonic() < deadline:
        try:
            if is_healthy(client.containers.get(TARGET_CONTAINER)):
                return True
        except docker.errors.DockerException:
            pass
        time.sleep(2)
    return False

def stop_demo():
    experiment = create_experiment()
    client = docker.from_env()
    try:
        client.containers.get(TARGET_CONTAINER).stop(timeout=10)
        print(f"Experiment {experiment['id']}: stopped {TARGET_CONTAINER}; waiting for watchdog recovery.")
        if not wait_for_recovery(client):
            complete_experiment(experiment["id"], "failed", "Recovery timeout: demo-app did not become healthy.")
            raise RuntimeError("recovery timeout")
        complete_experiment(experiment["id"], "recovered", "Watchdog restored the isolated demo-app health check.")
        print(f"Experiment {experiment['id']}: recovery verified.")
    except (docker.errors.DockerException, requests.RequestException) as exc:
        try:
            complete_experiment(experiment["id"], "failed", f"Experiment failed: {exc}")
        except requests.RequestException:
            pass
        raise RuntimeError(f"container-crash experiment failed: {exc}") from exc

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] != "stop_demo":
        raise SystemExit("Usage: python runner.py stop_demo")
    if os.getenv("CHAOSLAB_ENABLED") != "true":
        raise SystemExit("Set CHAOSLAB_ENABLED=true for an explicit local experiment.")
    stop_demo()
