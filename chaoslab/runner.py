"""Bounded ChaosLab runner: only the isolated demo-app can be stopped."""
import os, sys
import docker

ALLOWED_TARGET = "demo-app"
def stop_demo():
    client = docker.from_env()
    container = client.containers.get("nova-demo-app-1")
    container.stop(timeout=10)
    print("Stopped isolated demo-app. The watchdog should recover it.")
if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] != "stop_demo":
        raise SystemExit("Usage: python runner.py stop_demo")
    if os.getenv("CHAOSLAB_ENABLED") != "true":
        raise SystemExit("Set CHAOSLAB_ENABLED=true for an explicit local experiment.")
    stop_demo()
