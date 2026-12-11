# UNAMA WebAR

Realidade aumentada no navegador do celular: a câmera reconhece uma imagem da UNAMA e mostra modelo 3D, áudio, vídeo e o Instagram da instituição. O conteúdo é cadastrado por um painel admin, sem mexer em código.

Arquitetura e decisões: [docs/ARQUITETURA.md](docs/ARQUITETURA.md). Como contribuir: [CONTRIBUTING.md](CONTRIBUTING.md).

## Rodar (um comando)

Precisa só de Docker Desktop.

```bash
make up          # sobe tudo (copia o .env na primeira vez)
make migrate     # cria as tabelas
make seed        # cadastra os 3 alvos de exemplo
make superuser   # cria seu login do admin
```

| O quê | Onde |
|---|---|
| Site | http://localhost:8080 |
| Site em HTTPS (câmera) | https://localhost:8443 |
| Admin (cadastro de conteúdo) | http://localhost:8080/admin/ |
| Documentação da API | http://localhost:8080/api/docs/ |
| Console do MinIO (arquivos) | http://localhost:9001 (usuário e senha no `.env`) |

Sem `make` (Windows): use `docker compose up --build -d` e `docker compose exec backend python manage.py <comando>`.

## Testar no celular

A câmera só abre em HTTPS. Com o celular na mesma rede Wi-Fi do PC:

1. Descubra o IP do PC (`ipconfig`, campo IPv4).
2. No celular abra `https://<IP do PC>:8443`.
3. O navegador avisa que o certificado não é confiável (é o certificado local). Aceite para continuar.
4. Libere a câmera e aponte para uma das imagens em `frontend/assets/images/`.

## Comandos

`make test` · `make lint` · `make format` · `make logs` · `make down`
