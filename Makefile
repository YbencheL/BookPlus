COMPOSE = docker compose --env-file .env -f infra/docker-compose.yml

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

reset:
	$(COMPOSE) down -v

rebuild:
	$(COMPOSE) up -d --build --force-recreate

logs:
	$(COMPOSE) logs -f

status:
	$(COMPOSE) ps

db-shell:
	$(COMPOSE) exec postgres psql -U $${POSTGRES_USER:-bookme} -d $${POSTGRES_DB:-bookme_db}

test:
	backend/mvnw -f backend/pom.xml test

.PHONY: up down reset rebuild logs status db-shell test
