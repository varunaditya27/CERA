PY := .venv/bin/python
API_PORT := 8000
WEB_PORT := 3000
RUN := .run

.PHONY: help install build up down restart status logs test a11y

help:
	@echo "make install   create .venv and install backend and web dependencies"
	@echo "make up        start the API and the web app in the background"
	@echo "make down      stop both"
	@echo "make restart   rebuild the web app and start both again"
	@echo "make status    show whether each server answers"
	@echo "make logs      follow both logs"
	@echo "make test      run the backend tests"
	@echo "make a11y      run the accessibility scan (servers must be up)"

install:
	python3 -m venv .venv
	$(PY) -m pip install -r backend/requirements.txt -r backend/requirements-research.txt -r backend/requirements-embeddings.txt
	cd web && npm ci

build:
	cd web && npm run build

up:
	@mkdir -p $(RUN)
	@test -f web/.next/BUILD_ID || $(MAKE) build
	@fuser $(API_PORT)/tcp >/dev/null 2>&1 || (OMP_NUM_THREADS=1 PYTHONPATH=backend:. setsid -f $(PY) -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port $(API_PORT) < /dev/null > $(RUN)/api.log 2>&1)
	@fuser $(WEB_PORT)/tcp >/dev/null 2>&1 || (cd web && setsid -f npm run start < /dev/null > ../$(RUN)/web.log 2>&1)
	@for i in $$(seq 1 30); do curl -sf localhost:$(API_PORT)/api/health >/dev/null && curl -sf localhost:$(WEB_PORT)/ >/dev/null && break; sleep 1; done
	@$(MAKE) --no-print-directory status

down:
	@fuser -k $(API_PORT)/tcp $(WEB_PORT)/tcp >/dev/null 2>&1 || true
	@echo stopped

restart: down build
	@sleep 1
	@$(MAKE) --no-print-directory up

status:
	@curl -sf localhost:$(API_PORT)/api/health >/dev/null && echo "api  up    http://127.0.0.1:$(API_PORT)" || echo "api  down"
	@curl -sf localhost:$(WEB_PORT)/ >/dev/null && echo "web  up    http://127.0.0.1:$(WEB_PORT)" || echo "web  down"

logs:
	tail -f $(RUN)/api.log $(RUN)/web.log

test:
	OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 PYTHONPATH=backend:. $(PY) -m unittest discover -s backend/tests -t backend

a11y:
	cd web && CHROME_PATH=$${CHROME_PATH:-/usr/bin/google-chrome} npm run check:a11y
