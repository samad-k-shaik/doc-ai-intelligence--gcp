# Everyday commands for the whole app. Run `make` to see the list.

PYTHON ?= python3
IMAGE  ?= doc-ai
VENV   := backend/.venv

.DEFAULT_GOAL := help
.PHONY: help install dev dev-ui test docker docker-run deploy

help: ## Show this list
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  make %-11s %s\n", $$1, $$2}'

install: ## Install the UI (npm) and the API (Python venv in backend/.venv)
	cd frontend && npm install
	$(PYTHON) -m venv $(VENV)
	$(VENV)/bin/pip install --quiet -r backend/requirements-dev.txt

dev: ## Run the API (port 8080) and the UI (http://localhost:5173) together
	@echo "UI: http://localhost:5173  (calls the API through /api)   API docs: http://localhost:8080/docs"
	@trap 'kill 0' INT TERM EXIT; \
	(cd backend && .venv/bin/uvicorn app.main:app --reload --port 8080) & \
	(cd frontend && VITE_USE_MOCK=false VITE_API_BASE_URL=/api npm run dev) & \
	wait

dev-ui: ## Run only the UI, on mock data (no API needed)
	cd frontend && npm run dev

test: ## Run every check: API tests and lint, UI lint, tests and production build
	cd backend && .venv/bin/python -m pytest -q && .venv/bin/ruff check .
	cd frontend && npm run lint && npm test && npm run build

docker: ## Build the one image with the UI and the API
	docker build -t $(IMAGE) .

docker-run: docker ## Build, then run the image at http://localhost:8080 (offline fakes, no GCP)
	docker run --rm -p 8080:8080 $(IMAGE)

deploy: ## Deploy to Cloud Run: make deploy PROJECT_ID=my-project
	@test -n "$(PROJECT_ID)" || (echo "Set PROJECT_ID, e.g. make deploy PROJECT_ID=my-project" && exit 1)
	PROJECT_ID=$(PROJECT_ID) ./infra/deploy.sh
