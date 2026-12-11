# Contratos entre as equipes

**Regra de ouro: nenhuma tarefa espera outra equipe.** Tudo de que você precisa está aqui ou na própria issue. Dentro da mesma equipe uma tarefa pode depender de outra; entre equipes, nunca.

Para isso, cada fronteira tem um contrato escrito e um dado de exemplo pronto:

| Fronteira | Contrato | Dado pronto para usar |
|---|---|---|
| Front ⇄ Backend (conteúdo) | seção 1 | `frontend/data/content.json` (igual à resposta da API) |
| Front ⇄ Backend (eventos de uso) | seção 2 | exemplo de corpo abaixo; o front trata falha em silêncio |
| Front ⇄ Verificação da câmera | seção 3 | função pura, testável sozinha |
| Módulos da experiência AR | seção 4 | cada módulo tem um teste com dados de `content.json` |

## 1. Conteúdo (API e `content.json`)

`GET /api/v1/ar/conteudos/` devolve uma **lista** destes objetos. `GET /api/v1/ar/conteudos/target/<n>/` devolve um deles. O arquivo `frontend/data/content.json` tem exatamente o mesmo formato, com caminhos relativos a `frontend/` em vez de URLs.

| Campo | Tipo | Significado |
|---|---|---|
| `target_index` | inteiro | posição do alvo, único |
| `nft` | texto | nome-base dos descritores NFT, sem extensão (`assets/marker/imagem-audio`) |
| `nome` | texto | nome interno do conteúdo |
| `rotulo` | texto | texto exibido na tela (vazio = não mostra) |
| `imagem` | texto | imagem de referência do alvo |
| `modelo_3d` | texto ou `null` | arquivo `.glb` |
| `escala_3d` | número | escala do modelo no alvo (calibrada no celular) |
| `rotacao_3d` | texto | graus `"x y z"` |
| `audio` | texto ou `null` | narração |
| `video` | texto ou `null` | vídeo |
| `instagram_url` | texto | link, pode ser vazio |

**Todo recurso pode ser `null`.** O front nunca quebra por falta de um deles.

Se mudar o contrato: atualize `backend/ar/tests.py`, `frontend/tests/contrato.test.js`, `frontend/data/content.json` e este arquivo no **mesmo PR** (só o tech lead aprova).

## 2. Eventos de uso (Gavião ⇄ front)

O front avisa o backend quando um alvo é reconhecido, para estatística. Nunca bloqueia a experiência: se falhar, ignora.

`POST /api/v1/ar/eventos/` com `Content-Type: application/json`:

```json
{ "target_index": 1, "tipo": "reconhecido" }
```

`tipo` aceita `reconhecido`, `perdido`, `video_iniciado`, `audio_iniciado`, `instagram_clicado`. Resposta `201` com `{}`. Alvo inexistente ou tipo inválido: `400`. Sem login. Limite de envio por IP: 60 por minuto (`429`).

## 3. Verificação da câmera (Coruja)

O módulo `frontend/js/camera-guard.js` exporta uma função assíncrona:

```js
checarCamera() // → { ok: boolean, motivo: "ok" | "sem-https" | "sem-suporte" | "permissao-negada" | "sem-camera" | "erro" }
```

Ela não mexe na tela. Quem exibe a mensagem usa o `motivo`. A página `frontend/pages/erro-camera.html?motivo=<motivo>` mostra a explicação certa para cada um.

## 4. Módulos da experiência AR (Falcão)

Dentro da equipe, mas combinado aqui para trabalharem em paralelo. Todos em `frontend/js/`, ES modules, sem `<script>` inline novo.

| Módulo | Exporta |
|---|---|
| `content.js` | `carregarConteudos()` → lista no formato da seção 1 (tenta a API, cai para `data/content.json`; timeout 3 s) |
| `scene.js` | `montarCena(conteudos)` → cria um `<a-nft>` por item dentro do `<a-scene>` e devolve `{ porIndice }` |
| `media.js` | `criarMidia(conteudo)` → `{ tocar(), parar() }` para áudio e vídeo (desbloqueio no toque e botão de fallback) |
| `model.js` | `criarModelo(conteudo)` → entidade A-Frame com escala, rotação e animação aplicadas |
| `ui.js` | `iniciarUI()` → escuta os eventos abaixo e mostra rótulo, Instagram e estados |
| `calibrar.js` | modo `?debug=1`: mostra FPS, `target_index` e sliders que exportam JSON |

Eventos do DOM, disparados em `document` pelo `scene.js`: `ar:encontrado` e `ar:perdido`, com `detail: { targetIndex, conteudo }`.

## 5. Dados de exemplo prontos

- `make seed` cadastra os 3 alvos no banco; `frontend/data/content.json` tem os mesmos 3.
- Postgres, bucket e HTTPS já sobem com `make up`. Ninguém precisa montar infraestrutura.
