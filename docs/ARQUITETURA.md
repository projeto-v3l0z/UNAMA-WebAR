# Arquitetura · UNAMA WebAR

Fonte de verdade técnica do projeto. Qualquer mudança que contrarie este documento passa pelo tech lead antes.

## Visão geral

O celular abre o site, a câmera reconhece uma imagem e o front mostra o conteúdo ligado a ela (modelo 3D, áudio, vídeo, rótulo, Instagram). O conteúdo vem do backend, para que a equipe da UNAMA cadastre novas imagens sem mexer em código.

```
celular ─ https ─▶ Caddy (web) ─┬─▶ /            site estático (frontend/)
                                ├─▶ /api, /admin  Django + DRF (backend/) ─▶ Postgres
                                └─▶ /media        MinIO (bucket webar)    ◀─ Django grava aqui
```

Em produção: o bucket vira o Supabase Storage (S3 compatível) e o `MEDIA_PUBLIC_BASE` aponta para a URL pública dele. O resto não muda.

## Pastas

| Pasta | O que é | Dono |
|---|---|---|
| `frontend/` | Site estático: landing (`index.html`) e experiência AR (`pages/page_AR.html`). Sem build. | Equipe Front/AR |
| `backend/ar/` | Modelos `ARTarget` e `ConteudoAR`, API pública de leitura, admin | Equipe Backend |
| `docker/caddy/` | Servidor web local com HTTPS | Tech lead |
| `docs/` | Este documento e os guias | Tech lead |

## Decisões (ADR curto)

1. **A-Frame 1.5.0 + AR.js NFT, sem migrar para MindAR.** Já funciona nos 3 alvos. Reavaliar só com medição em celular real mostrando ganho.
2. **Front sem build.** Scripts ES modules servidos direto. Quem precisar de bundler propõe antes.
3. **O front nunca escreve conteúdo.** A API é só leitura e pública. Escrita só pelo admin do Django.
4. **Todo recurso de conteúdo é opcional** (modelo, áudio, vídeo, rótulo). O front trata `null` sem quebrar.
5. **Arquivos nunca no banco.** O banco guarda o caminho; o arquivo fica no bucket.
6. **Calibração (escala, rotação do 3D) é dado, não código.** Fica em `ConteudoAR.escala_3d` e `rotacao_3d`.
7. **HTTPS é obrigatório** para a câmera. Localhost funciona no PC; o celular usa `https://<IP do PC>:8443`.

## Contrato da API (v1)

Público, só leitura, sem login. Documentação interativa em `/api/docs/`.

| Método | Rota | Resposta |
|---|---|---|
| GET | `/api/v1/ar/conteudos/` | lista dos conteúdos de alvos ativos |
| GET | `/api/v1/ar/conteudos/target/<n>/` | conteúdo do alvo `n` (404 se não existe ou está inativo) |

Exemplo de resposta:

```json
{
  "target_index": 1,
  "nft": "assets/marker/imagem-personagem",
  "nome": "Personagem UNAMA",
  "rotulo": "Conheça a UNAMA",
  "imagem": "https://…/media/imagens/….jpg",
  "modelo_3d": "https://…/media/modelos/….glb",
  "escala_3d": 170.0,
  "rotacao_3d": "0 0 90",
  "audio": "https://…/media/audios/….mp4",
  "video": null,
  "instagram_url": "https://www.instagram.com/…"
}
```

Contratos entre as equipes, módulos e dados de exemplo: [CONTRATOS.md](CONTRATOS.md).

## Regras de código

- Python: `ruff` (lint e format), testes com `python manage.py test`. Todo endpoint novo tem teste.
- Toda migration criada com `make makemigrations` e commitada. O CI barra migration esquecida.
- JS: um módulo por responsabilidade, sem `<script>` inline novo. Nada de URL, nome de sala ou chave fixos no código.
- Mídia no mobile: o navegador bloqueia autoplay. Preserve o desbloqueio no primeiro toque e o botão de fallback.
- Sem segredo no repositório. `.env` fica fora do git.

## Fora do escopo agora

Identificação de professores, salas detalhadas e navegação com setas (Fases 4 e 5 do documento de requisitos). A arquitetura deixa o caminho: `ARTarget` ganha um tipo e `ConteudoAR` ganha campos, sem quebrar a API v1.

## Pontos em aberto

- Pipeline para gerar os descritores NFT (`.fset`, `.fset3`, `.iset`) a partir da imagem enviada no admin. Hoje o campo `descritores_nft` guarda só o nome-base.
- Link oficial do Instagram da UNAMA: o do seed é provisório (a confirmar).
- Hospedagem de produção com HTTPS (a confirmar).
