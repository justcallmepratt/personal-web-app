# One entry point for the checks AGENTS.md lists, from the ci-baseline kit.
# CI runs each area in its own job (.github/workflows/ci.yml); these targets run the same
# commands, so `make verify-frontend` on a laptop is the check CI runs.
#
# Deploys are not here on purpose: Vercel and Railway deploy on every push to main
# (docs/DEPLOYMENT.md), and migrations are still applied by hand (docs/PRACTICES_REVIEW_2026-12.md, P6).

SHELL := /bin/bash
.SHELLFLAGS := -euo pipefail -c
.DEFAULT_GOAL := help

BASE_URL    ?= https://personal-web-app-api-production.up.railway.app
HEALTH_PATH ?= /actuator/health

PNPM_CHECK = pnpm install --frozen-lockfile && pnpm exec tsc --noEmit && pnpm lint && pnpm test && pnpm build

.PHONY: help verify verify-baseline verify-frontend verify-admin verify-kafka verify-backend verify-importer verify-scout smoke

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-16s %s\n", $$1, $$2}'

verify: verify-baseline verify-importer verify-scout verify-frontend verify-admin verify-kafka verify-backend ## Every check CI runs (the backend needs Docker)

verify-baseline: ## Config, Docker and CI hygiene (ci-baseline check)
	node .ci-baseline/bin/ci-baseline.mjs check .

verify-frontend: ## The public site
	cd frontend && $(PNPM_CHECK)

verify-admin: ## The owner inbox under /admin
	cd apps/admin && $(PNPM_CHECK)

verify-kafka: ## The Kafka demo app
	cd apps/kafka && $(PNPM_CHECK)

verify-backend: ## Unit, slice and PostgreSQL tests plus the coverage gate (Testcontainers needs Docker)
	cd backend && mvn -B verify

verify-importer: ## The JobSync importer CLI
	cd tools/jobsync-importer && npm test

verify-scout: ## The job-scout CLI
	cd tools/job-scout && npm test

smoke: ## The deployed API answers its health check (override BASE_URL for another target)
	curl --fail --silent --show-error --retry 5 --retry-delay 6 --retry-all-errors --max-time 10 "$(BASE_URL)$(HEALTH_PATH)"
