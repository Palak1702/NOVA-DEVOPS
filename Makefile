.PHONY: up down logs test health chaos
up:
	docker compose up --build -d
down:
	docker compose down
logs:
	docker compose logs -f
test:
	cd backend && python3 -m pytest -q
health:
	./scripts/health-check.sh
chaos:
	CHAOSLAB_ENABLED=true docker compose --profile chaos run --rm -e CHAOSLAB_ENABLED=true chaoslab stop_demo
