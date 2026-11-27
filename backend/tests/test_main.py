import pytest
from fastapi import HTTPException
from app.main import health

def test_health_is_healthy():
    response = health()
    assert response["status"] == "healthy"
    assert response["uptime_seconds"] >= 0


def test_health_failure_can_be_injected_for_rollback_validation(monkeypatch):
    monkeypatch.setenv("NOVA_FAIL_HEALTH", "true")
    with pytest.raises(HTTPException) as error:
        health()
    assert error.value.status_code == 503
