.PHONY: up down logs migrate makemigrations superuser editor seed test lint format

.env:
	cp .env.example .env

up: .env
	docker compose up --build -d
	@echo "Site:  http://localhost:8080  (HTTPS: https://localhost:8443)"
	@echo "Admin: http://localhost:8080/admin/   API: http://localhost:8080/api/docs/"

down:
	docker compose down

logs:
	docker compose logs -f

migrate:
	docker compose exec backend python manage.py migrate

makemigrations:
	docker compose exec backend python manage.py makemigrations

superuser:
	docker compose exec backend python manage.py createsuperuser

editor:
	docker compose exec backend python manage.py criar_editor

# Carrega os 3 alvos que já existem no site (vídeo, personagem 3D, áudio da sala).
seed:
	docker compose exec backend python manage.py seed_demo

test:
	docker compose exec backend python manage.py test

lint:
	docker compose exec backend ruff check .
	docker compose exec backend ruff format --check .

format:
	docker compose exec backend ruff format .
