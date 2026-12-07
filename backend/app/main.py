from contextlib import asynccontextmanager
from datetime import datetime, timezone
import os
import time
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.responses import Response
from .database import Base, engine, get_db
from .models import Deployment, Experiment, Incident

STARTED = time.time()
REQUESTS = Counter("nova_http_requests_total", "HTTP requests", ["method", "path", "status"])
LATENCY = Histogram("nova_http_request_duration_seconds", "HTTP duration", ["method", "path"])
API_UP = Gauge("nova_api_up", "Whether the NOVA API process is available")
API_UPTIME = Gauge("nova_api_uptime_seconds", "NOVA API process uptime")
ACTIVE_INCIDENTS = Gauge("nova_active_incidents", "Number of unresolved incidents")
RECOVERIES = Counter("nova_recoveries_total", "Completed incident recoveries", ["service"])
RECOVERY_RECORDS = Gauge("nova_recovery_records", "Persisted resolved incidents")
RECOVERY_DURATION = Gauge("nova_last_recovery_duration_seconds", "Most recent recovery duration", ["service"])
DEPLOYMENTS = Counter("nova_deployments_total", "Deployment records created", ["status"])
EXPERIMENTS = Counter("nova_experiments_total", "Completed ChaosLab experiments", ["status"])
DEPLOYMENT_RECORDS = Gauge("nova_deployment_records", "Persisted deployment records", ["status"])
EXPERIMENT_RECORDS = Gauge("nova_experiment_records", "Persisted ChaosLab experiments", ["status"])
RECENT_REQUESTS: list[tuple[float, int]] = []
CHAOSLAB_TOKEN = os.getenv("CHAOSLAB_TOKEN", "")

@asynccontextmanager
async def lifespan(app: FastAPI):
    API_UP.set(1)
    Base.metadata.create_all(bind=engine)
    with Session(engine) as db:
        if not db.scalar(select(Deployment.id).limit(1)):
            db.add(Deployment(version="local-compose", status="succeeded", completed_at=datetime.now(timezone.utc)))
            db.commit()
    yield

app = FastAPI(title="NOVA API", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:8080"], allow_methods=["*"], allow_headers=["*"])

@app.middleware("http")
async def metrics(request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    path = request.url.path
    LATENCY.labels(request.method, path).observe(time.perf_counter() - started)
    REQUESTS.labels(request.method, path, response.status_code).inc()
    RECENT_REQUESTS.append((time.time(), response.status_code))
    del RECENT_REQUESTS[:-500]
    return response

@app.get("/health")
def health():
    if os.getenv("NOVA_FAIL_HEALTH", "false").lower() == "true":
        raise HTTPException(503, "Health-check failure injected for rollback validation")
    return {"status": "healthy", "uptime_seconds": int(time.time() - STARTED)}

@app.get("/api/chaos/error")
def bounded_chaos_error(request: Request):
    """Emit an explicitly authorized 503 for the isolated ChaosLab error-burst demo."""
    supplied_token = request.headers.get("X-NOVA-CHAOS-TOKEN", "")
    if not CHAOSLAB_TOKEN or supplied_token != CHAOSLAB_TOKEN:
        raise HTTPException(403, "ChaosLab authorization required")
    raise HTTPException(503, "Bounded ChaosLab error response injected")

@app.get("/metrics")
def metrics_endpoint():
    API_UP.set(1)
    API_UPTIME.set(time.time() - STARTED)
    with Session(engine) as db:
        deployment_counts: dict[str, int] = {}
        experiment_counts: dict[str, int] = {}
        incidents = list(db.scalars(select(Incident)))
        for record in db.scalars(select(Deployment)):
            deployment_counts[record.status] = deployment_counts.get(record.status, 0) + 1
        for experiment in db.scalars(select(Experiment)):
            experiment_counts[experiment.status] = experiment_counts.get(experiment.status, 0) + 1
    resolved_incidents = [incident for incident in incidents if incident.status == "resolved"]
    ACTIVE_INCIDENTS.set(sum(incident.status == "open" for incident in incidents))
    RECOVERY_RECORDS.set(len(resolved_incidents))
    latest_recovery = max(resolved_incidents, key=lambda incident: incident.recovered_at or incident.detected_at, default=None)
    if latest_recovery and latest_recovery.recovery_duration_ms is not None:
        RECOVERY_DURATION.labels(latest_recovery.service).set(latest_recovery.recovery_duration_ms / 1000)
    for status, count in deployment_counts.items():
        DEPLOYMENT_RECORDS.labels(status).set(count)
    for status, count in experiment_counts.items():
        EXPERIMENT_RECORDS.labels(status).set(count)
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)

@app.get("/api/overview")
def overview(db: Session = Depends(get_db)):
    incidents = list(db.scalars(select(Incident).order_by(Incident.detected_at.desc()).limit(10)))
    active_incidents = sum(i.status == "open" for i in incidents)
    ACTIVE_INCIDENTS.set(active_incidents)
    return {"services": [{"name": "api", "status": "healthy"}, {"name": "demo-app", "status": "monitored"}], "uptime_seconds": int(time.time() - STARTED), "active_incidents": active_incidents, "incidents": [incident_view(i) for i in incidents], "metrics": metrics_summary()}

@app.get("/api/metrics/summary")
def metrics_summary():
    now = time.time()
    recent = [(timestamp, status) for timestamp, status in RECENT_REQUESTS if timestamp >= now - 300]
    total = len(recent)
    errors = sum(status >= 500 for _, status in recent)
    return {"window_seconds": 300, "requests": total, "error_rate": round((errors / total * 100) if total else 0, 2), "request_rate": round(total / 300, 3), "observed_at": datetime.now(timezone.utc)}

@app.get("/api/infrastructure")
def infrastructure():
    """Read-only view of the checked-in Terraform plan; never runs Terraform or AWS calls."""
    return {
        "provisioner": "Terraform",
        "provider": "AWS",
        "region": "ap-south-1",
        "status": "not_applied",
        "configuration_path": "infrastructure/terraform",
        "resources": [
            {"type": "aws_instance", "name": "nova", "detail": "t3.small EC2 host (configurable)"},
            {"type": "aws_security_group", "name": "nova", "detail": "HTTP/HTTPS public; SSH restricted to owner CIDR"},
        ],
        "safe_commands": ["terraform init", "terraform plan"],
        "note": "This dashboard reads checked-in configuration metadata only. Run apply manually only after reviewing cost and security implications.",
    }

@app.get("/api/deployments")
def deployments(db: Session = Depends(get_db)):
    records = db.scalars(select(Deployment).order_by(Deployment.created_at.desc()).limit(50))
    return [deployment_view(record) for record in records]

@app.post("/api/deployments")
def create_deployment(payload: dict, db: Session = Depends(get_db)):
    version = str(payload.get("version", "")).strip()
    if not version:
        raise HTTPException(422, "version is required")
    status = payload.get("status", "succeeded")
    if status not in {"succeeded", "failed", "rolled_back"}:
        raise HTTPException(422, "invalid deployment status")
    record = Deployment(version=version, status=status, completed_at=datetime.now(timezone.utc))
    db.add(record); db.commit(); db.refresh(record)
    DEPLOYMENTS.labels(status).inc()
    return deployment_view(record)

@app.get("/api/incidents")
def incidents(db: Session = Depends(get_db)):
    return [incident_view(i) for i in db.scalars(select(Incident).order_by(Incident.detected_at.desc()).limit(50))]

@app.post("/api/incidents")
def create_incident(payload: dict, db: Session = Depends(get_db)):
    service, failure_type = payload.get("service"), payload.get("failure_type")
    if not service or not failure_type:
        raise HTTPException(422, "service and failure_type are required")
    incident = Incident(service=service, failure_type=failure_type, detail=payload.get("detail"), attempts=payload.get("attempts", 0))
    db.add(incident); db.commit(); db.refresh(incident)
    ACTIVE_INCIDENTS.set(sum(item.status == "open" for item in db.scalars(select(Incident))))
    return incident_view(incident)

@app.post("/api/incidents/{incident_id}/recover")
def recover_incident(incident_id: str, db: Session = Depends(get_db)):
    incident = db.get(Incident, incident_id)
    if not incident: raise HTTPException(404, "incident not found")
    incident.status = "resolved"; incident.recovered_at = datetime.now(timezone.utc); incident.attempts += 1
    incident.recovery_duration_ms = int((incident.recovered_at - incident.detected_at).total_seconds() * 1000)
    db.commit(); db.refresh(incident)
    RECOVERIES.labels(incident.service).inc()
    RECOVERY_DURATION.labels(incident.service).set(incident.recovery_duration_ms / 1000)
    ACTIVE_INCIDENTS.set(sum(item.status == "open" for item in db.scalars(select(Incident))))
    return incident_view(incident)

@app.get("/api/experiments")
def experiments(db: Session = Depends(get_db)):
    return [experiment_view(e) for e in db.scalars(select(Experiment).order_by(Experiment.started_at.desc()).limit(50))]

@app.post("/api/experiments")
def create_experiment(payload: dict, db: Session = Depends(get_db)):
    allowed = {"stop_demo", "http_error_burst", "cpu_stress", "network_latency", "database_disconnect"}
    kind = payload.get("failure_type")
    if kind not in allowed: raise HTTPException(422, "unsupported or unsafe experiment")
    source = payload.get("source")
    implemented = {"stop_demo", "http_error_burst"}
    status = "running" if source == "chaoslab" and kind in implemented else "queued"
    detail = (
        "ChaosLab container-crash experiment is running."
        if kind == "stop_demo" and status == "running"
        else "ChaosLab bounded HTTP error-burst experiment is running."
        if kind == "http_error_burst" and status == "running"
        else "Experiment is queued; only bounded ChaosLab runners are implemented."
    )
    target = "api" if kind == "http_error_burst" else "demo-app"
    experiment = Experiment(failure_type=kind, target=target, status=status, detail=detail)
    db.add(experiment); db.commit(); db.refresh(experiment); return experiment_view(experiment)

@app.post("/api/experiments/{experiment_id}/complete")
def complete_experiment(experiment_id: str, payload: dict, db: Session = Depends(get_db)):
    experiment = db.get(Experiment, experiment_id)
    if not experiment:
        raise HTTPException(404, "experiment not found")
    status = payload.get("status")
    if status not in {"recovered", "failed"}:
        raise HTTPException(422, "invalid experiment completion status")
    experiment.status = status
    experiment.completed_at = datetime.now(timezone.utc)
    experiment.detail = str(payload.get("detail", experiment.detail))
    db.commit(); db.refresh(experiment)
    EXPERIMENTS.labels(status).inc()
    return experiment_view(experiment)

def incident_view(i):
    return {"id": str(i.id), "service": i.service, "failure_type": i.failure_type, "status": i.status, "detected_at": i.detected_at, "recovered_at": i.recovered_at, "attempts": i.attempts, "recovery_duration_ms": i.recovery_duration_ms, "detail": i.detail}
def experiment_view(e):
    return {"id": str(e.id), "failure_type": e.failure_type, "target": e.target, "status": e.status, "started_at": e.started_at, "completed_at": e.completed_at, "detail": e.detail}

def deployment_view(record):
    return {"id": str(record.id), "version": record.version, "status": record.status, "created_at": record.created_at, "completed_at": record.completed_at}
