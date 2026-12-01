# The one contract between people, CI and the deployment pipeline.
# CI calls these targets and nothing else, so `make verify` on a laptop is the same check
# CI runs. Replace each TODO with your stack's commands. A target left as TODO fails on
# purpose: an unconfigured pipeline must not look green.

SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c
.DEFAULT_GOAL := help

IMAGE       ?= app:local
ENV         ?= local
BASE_URL    ?= http://localhost:8080
HEALTH_PATH ?= /health

.PHONY: help verify build migrate deploy smoke

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-8s %s\n", $$1, $$2}'

verify: ## Lint, type check and test: the commit stage. Keep it under ~10 minutes
	@echo "TODO: lint, type check and tests (e.g. pnpm lint && pnpm test, or mvn -B verify)"; exit 1

build: ## Build the image once. The same image is promoted to every environment
	docker build --pull --label org.opencontainers.image.revision="$$(git rev-parse HEAD)" -t "$(IMAGE)" .

migrate: ## One-off admin process: apply pending migrations to ENV (expand/contract only)
	@echo "TODO: apply migrations to $(ENV) with DATABASE_URL (e.g. flyway migrate, prisma migrate deploy)"; exit 1

deploy: ## Release IMAGE (a digest) to ENV
	@test -n "$(IMAGE)" || { echo "IMAGE is required"; exit 1; }
	@echo "TODO: release $(IMAGE) to $(ENV) with DEPLOY_TOKEN (e.g. flyctl deploy --image, gcloud run deploy --image)"; exit 1

smoke: ## After a deploy: the health endpoint answers within about a minute
	curl --fail --silent --show-error --retry 10 --retry-delay 6 --retry-all-errors --max-time 10 "$(BASE_URL)$(HEALTH_PATH)"
