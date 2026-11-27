from app.main import health

def test_health_is_healthy():
    response = health()
    assert response["status"] == "healthy"
    assert response["uptime_seconds"] >= 0
