# UNAMA WebAR · Guia completo da equipe

> **Leia este arquivo inteiro, na ordem.** Ele substitui a reunião de abertura: explica o que estamos construindo, como o sistema funciona, como rodar na sua máquina, o que cada equipe faz e como trabalhar do primeiro ao último dia. Tudo o que você precisa saber para começar está aqui. Se depois de ler algo ainda estiver confuso, veja a seção 13 (como pedir ajuda).

**Repositório:** https://github.com/projeto-v3l0z/UNAMA-WebAR
**Quadro de tarefas:** https://github.com/orgs/projeto-v3l0z/projects/6
**Tech lead (quem decide e revisa):** Luiz (`D-camara` no GitHub)

## Sumário

1. [O que estamos construindo](#1-o-que-estamos-construindo)
2. [Como funciona, do celular ao banco de dados](#2-como-funciona-do-celular-ao-banco-de-dados)
3. [As tecnologias, sem mistério](#3-as-tecnologias-sem-mistério)
4. [O mapa do repositório](#4-o-mapa-do-repositório)
5. [Rodando o projeto na sua máquina](#5-rodando-o-projeto-na-sua-máquina)
6. [Testando no celular](#6-testando-no-celular)
7. [As equipes e as tarefas](#7-as-equipes-e-as-tarefas)
8. [Como trabalhar: do código ao merge](#8-como-trabalhar-do-código-ao-merge)
9. [Os 5 dias da sprint](#9-os-5-dias-da-sprint)
10. [Como fazer um bom review](#10-como-fazer-um-bom-review)
11. [Regras que não mudam](#11-regras-que-não-mudam)
12. [Quando uma tarefa está pronta](#12-quando-uma-tarefa-está-pronta)
13. [Como pedir ajuda](#13-como-pedir-ajuda)
14. [Problemas comuns e soluções](#14-problemas-comuns-e-soluções)
15. [Glossário](#15-glossário)

---

## 1. O que estamos construindo

**Realidade aumentada (AR)** é colocar conteúdo digital "em cima" do mundo real, vendo pela câmera do celular. **WebAR** é isso rodando **dentro do navegador**: a pessoa não instala aplicativo, só abre um link.

Nosso sistema funciona assim para o usuário final:

1. A pessoa escaneia um QR code ou abre o link do site no celular.
2. Aperta "Iniciar experiência" e libera a câmera.
3. Aponta a câmera para uma **imagem da UNAMA** (um cartaz, um banner, a porta de uma sala).
4. O sistema **reconhece a imagem** e mostra o conteúdo ligado a ela: um **personagem 3D**, um **áudio** de apresentação, um **vídeo** e o link do **Instagram da UNAMA**.

Dois usos previstos:

- **Divulgação da UNAMA:** uma imagem comum vira uma experiência interativa.
- **Identificação de salas (futuro):** apontar para a placa de uma sala e ouvir/ver o nome dela.

### Onde estamos hoje

Já existe uma versão funcionando, feita antes de vocês: um site estático com 3 imagens "coladas" no código (uma mostra vídeo, outra mostra o personagem 3D com narração, outra toca o áudio do nome de uma sala).

**O problema:** tudo está escrito à mão dentro de um único arquivo HTML. Para cadastrar uma imagem nova, é preciso editar código. Não escala, não dá para a equipe da UNAMA usar.

### Para onde vamos (o objetivo da Sprint 1)

- O site passa a **ler o conteúdo de uma API**, em vez de ter tudo fixo no código.
- Existe um **painel admin** onde alguém sem conhecimento técnico cadastra imagem, modelo 3D, áudio e vídeo.
- A experiência fica **robusta no celular de verdade**: tratando câmera negada, sem internet, áudio bloqueado.
- Fica pronta a base para, no futuro, mostrar informações de salas e professores e até setas em AR guiando até uma sala.

**Importante:** isto é um projeto nosso, sem cliente externo. A ideia foi levada pelo coordenador do curso e estamos construindo para valer. Trate como um produto real.

---

## 2. Como funciona, do celular ao banco de dados

```
   CELULAR (navegador)                      SERVIDOR
┌─────────────────────────┐        ┌──────────────────────────────┐
│ Site AR (frontend/)     │        │ Caddy  (porta de entrada)    │
│  • câmera               │ ─────▶ │   ├─ /           → site      │
│  • reconhece a imagem   │ https  │   ├─ /api /admin → Django    │
│  • mostra 3D/áudio/vídeo│        │   └─ /media      → MinIO     │
└─────────────────────────┘        │                              │
                                   │ Django + API (backend/)      │
                                   │   ├─ Postgres (os dados)     │
                                   │   └─ MinIO (os arquivos)     │
                                   └──────────────────────────────┘
```

O caminho de uma leitura, passo a passo:

1. O site (no celular) abre a câmera e fica procurando as imagens cadastradas.
2. Quando reconhece uma, ele sabe o **`target_index`** dela (o número da imagem: 0, 1, 2...).
3. Ele pede à API: "qual o conteúdo do alvo número 1?" (`GET /api/v1/ar/conteudos/target/1/`).
4. O Django consulta o **Postgres** e responde com um JSON: nome, rótulo, onde estão o modelo 3D, o áudio, o vídeo, o link do Instagram, e a escala do modelo.
5. O site baixa os arquivos (que estão no **MinIO**, servidos pelo caminho `/media`) e mostra tudo em cima da imagem.

### O banco de dados: dois modelos

- **`ARTarget`** = a imagem que a câmera reconhece (o "marcador"): nome, imagem, `target_index`, se está ativo.
- **`ConteudoAR`** = o que aparece quando o alvo é reconhecido: rótulo, modelo 3D, escala e rotação do modelo, áudio, vídeo, link do Instagram. **Todo recurso é opcional.**

Os **arquivos grandes não ficam no banco**: o banco guarda só o caminho; o arquivo fica no MinIO.

### O contrato da API (leia com atenção)

`GET /api/v1/ar/conteudos/` devolve uma **lista**; `GET /api/v1/ar/conteudos/target/<n>/` devolve um item. Formato de cada item:

```json
{
  "target_index": 1,
  "nft": "assets/marker/imagem-personagem",
  "nome": "Personagem UNAMA",
  "rotulo": "Conheça a UNAMA",
  "imagem": "http://localhost:8080/media/imagens/imagem-personagem.jpg",
  "modelo_3d": "http://localhost:8080/media/modelos/personagem-unama-compressed.glb",
  "escala_3d": 170.0,
  "rotacao_3d": "0 0 90",
  "audio": "http://localhost:8080/media/audios/audio-unama.mp4",
  "video": null,
  "instagram_url": "https://www.instagram.com/unama/"
}
```

| Campo | Significado |
|---|---|
| `target_index` | número do alvo, único |
| `nft` | nome-base dos arquivos de reconhecimento da imagem (sem extensão) |
| `nome` | nome interno do conteúdo |
| `rotulo` | texto que aparece na tela (vazio = não mostra) |
| `imagem` | a imagem de referência |
| `modelo_3d` | arquivo `.glb` ou `null` |
| `escala_3d` | tamanho do modelo sobre a imagem (calibrado no celular) |
| `rotacao_3d` | rotação em graus, `"x y z"` |
| `audio` / `video` | arquivo ou `null` |
| `instagram_url` | link, pode ser vazio |

**Regra:** qualquer recurso pode ser `null`. O site **nunca** pode quebrar por falta de um deles.

Existe um arquivo com **exatamente o mesmo formato** em `frontend/data/content.json`. É o dado de exemplo para o front trabalhar **sem precisar do backend rodando**.

### Os eventos de uso (para estatística)

O site avisa o backend quando algo acontece, para contarmos quantas vezes cada imagem é reconhecida:

`POST /api/v1/ar/eventos/` com `{ "target_index": 1, "tipo": "reconhecido" }`.

`tipo` aceita: `reconhecido`, `perdido`, `video_iniciado`, `audio_iniciado`, `instagram_clicado`. Resposta `201` com `{}`; `400` para alvo inexistente ou tipo inválido; `429` acima de 60 por minuto por IP. Sem login. O site **nunca** pode travar por falha nisso: se der erro, ignora em silêncio.

### Por que esses contratos existem

Para **nenhuma equipe esperar outra**. O front não precisa do backend pronto (usa o JSON). O backend não precisa do front pronto (testa pelo admin e pelo `curl`). A página de erro da câmera não precisa da verificação da câmera pronta (recebe o motivo pela URL). O contrato é a combinação entre as equipes. **Quem quiser mudar um contrato fala com o Luiz primeiro.**

---

## 3. As tecnologias, sem mistério

| Tecnologia | Para que serve aqui | Onde mexer |
|---|---|---|
| **A-Frame** | Biblioteca para montar a cena 3D com tags parecidas com HTML (`<a-scene>`, `<a-entity>`) | `frontend/pages/page_AR.html` |
| **AR.js (modo NFT)** | Reconhece as imagens pela câmera. Cada imagem tem 3 arquivos (`.fset`, `.fset3`, `.iset`) gerados antes | `frontend/assets/marker/` |
| **Three.js** | O motor 3D por baixo do A-Frame. Você raramente mexe direto | — |
| **HTML, CSS, JS puro** | O site todo. **Não tem build**, o navegador lê os arquivos direto | `frontend/` |
| **Django + Django REST Framework** | O backend: banco, painel admin e API | `backend/` |
| **PostgreSQL** | O banco de dados | roda no Docker |
| **MinIO** | Guarda os arquivos (modelos, áudios, vídeos, imagens). Funciona como o Supabase Storage de produção | roda no Docker |
| **Caddy** | Servidor web de entrada: entrega o site, repassa `/api` e `/admin` ao Django e `/media` ao MinIO, e dá o **HTTPS** | `docker/caddy/Caddyfile` |
| **Docker / Docker Compose** | Sobe tudo isso de uma vez, igual em todas as máquinas. **Acabou o "na minha máquina não roda"** | `docker-compose.yml` |

**Observação:** o documento original do projeto fala em MindAR. A decisão do tech lead é **manter o AR.js**, que já funciona com as 3 imagens. Não migre.

---

## 4. O mapa do repositório

```
UNAMA-WebAR/
├── frontend/                 ← o site (o que o celular abre)
│   ├── index.html            landing (página inicial)
│   ├── pages/page_AR.html    a experiência AR (câmera + reconhecimento)
│   ├── css/style.css         estilos da landing
│   ├── js/                   módulos JS (a maioria será criada nesta sprint)
│   ├── data/content.json     dado de exemplo (mesmo formato da API)
│   ├── assets/               imagens, modelo 3D, áudios, vídeo, arquivos NFT
│   └── tests/                testes do front (node --test)
├── backend/                  ← o servidor
│   ├── config/               configurações do Django
│   └── ar/                   app principal: modelos, API, admin, testes
├── docker/caddy/Caddyfile    configuração do servidor web e do HTTPS
├── docker-compose.yml        sobe tudo (banco, arquivos, backend, web)
├── Makefile                  atalhos (make up, make test...)
├── .env.example              modelo das variáveis (copie para .env)
├── docs/                     documentação (este guia, arquitetura, contratos)
└── .github/                  CI, template de PR
```

Quem mexe em quê:

- **Gavião:** `backend/` e `frontend/js/analytics.js`.
- **Coruja:** `frontend/js/camera-guard.js` e **páginas novas** em `frontend/pages/` (mais a landing).
- **Falcão:** `frontend/pages/page_AR.html` e os módulos de AR em `frontend/js/`.

---

## 5. Rodando o projeto na sua máquina

**Faça isto no dia 1.** Não deixe para depois: se der problema no Docker, você descobre cedo.

### O que você precisa instalar

- **Git** — https://git-scm.com
- **Docker Desktop** — https://www.docker.com/products/docker-desktop (precisa estar **aberto e rodando**; no Windows pode pedir para ativar o WSL2, aceite)
- Um editor de código (VS Code, por exemplo)
- Opcional: **Node.js 22** (só para rodar os testes do front) e `make`

### Passo a passo

```bash
git clone https://github.com/projeto-v3l0z/UNAMA-WebAR.git
cd UNAMA-WebAR
git checkout dev
cp .env.example .env
docker compose up --build -d
docker compose exec backend python manage.py seed_demo
docker compose exec backend python manage.py createsuperuser
```

O que cada comando faz:

| Comando | O que faz |
|---|---|
| `git checkout dev` | vai para a branch de desenvolvimento (**sempre trabalhe a partir dela**) |
| `cp .env.example .env` | cria o arquivo de configuração local. O `.env` **nunca** vai para o git |
| `docker compose up --build -d` | constrói e sobe tudo em segundo plano. A primeira vez demora alguns minutos |
| `seed_demo` | cadastra os 3 alvos de exemplo no banco (com os arquivos já em `frontend/assets`) |
| `createsuperuser` | cria o **seu** login do admin (escolha uma senha sua; não anote em lugar público) |

Quem tem `make`: `make up`, `make seed`, `make superuser`.

### Como saber que deu certo

| O quê | Endereço | Deve mostrar |
|---|---|---|
| Site | http://localhost:8080 | a landing da UNAMA WebAR |
| Site em HTTPS | https://localhost:8443 | o mesmo (o navegador vai avisar do certificado: aceite) |
| API | http://localhost:8080/api/v1/ar/conteudos/ | uma lista com 3 itens em JSON |
| Documentação da API | http://localhost:8080/api/docs/ | a página interativa da API |
| Painel admin | http://localhost:8080/admin/ | tela de login (use o superuser que você criou) |
| Console do MinIO | http://localhost:9001 | login (usuário e senha estão no seu `.env`) |

### Comandos do dia a dia

| Faz o quê | Com make | Sem make |
|---|---|---|
| Ver os logs | `make logs` | `docker compose logs -f` |
| Rodar os testes do back | `make test` | `docker compose exec backend python manage.py test` |
| Conferir o código (lint) | `make lint` | `docker compose exec backend ruff check .` |
| Formatar o código | `make format` | `docker compose exec backend ruff format .` |
| Criar migration | `make makemigrations` | `docker compose exec backend python manage.py makemigrations` |
| Aplicar migrations | `make migrate` | `docker compose exec backend python manage.py migrate` |
| Testes do front | — | `cd frontend && npm test` |
| Desligar tudo | `make down` | `docker compose down` |

**Edição ao vivo:** o código do `backend/` e do `frontend/` é espelhado nos containers. Salvou o arquivo, o resultado aparece (o front, ao recarregar a página; o back reinicia sozinho).

---

## 6. Testando no celular

A câmera do navegador **só funciona em HTTPS**. O projeto já sobe com HTTPS local. Para testar no celular:

1. Celular e PC na **mesma rede Wi-Fi**.
2. No PC, descubra o IP: no Windows, `ipconfig` e procure "Endereço IPv4" (algo como `192.168.0.15`).
3. No celular, abra `https://<IP do PC>:8443/pages/page_AR.html`.
4. O navegador vai avisar que o certificado não é confiável (é o certificado local de desenvolvimento). Aceite e continue.
5. Libere a câmera.
6. Aponte para uma das imagens de `frontend/assets/images/` aberta **na tela do PC** (ou impressa).

**Não abre?** O firewall do Windows pode estar bloqueando. Libere a porta `8443` para a rede **privada**.

**Dica:** para testar o fluxo no próprio PC, use `https://localhost:8443` com a câmera do notebook. Para **calibrar o 3D** (tamanho e posição), só celular de verdade resolve.

---

## 7. As equipes e as tarefas

As equipes são as mesmas do Veloz Board. **Nenhuma tarefa espera outra equipe.** Dentro da sua equipe uma tarefa pode depender de outra.

Cada tarefa é uma **issue** no GitHub, com o que fazer, os arquivos que você pode mexer e o "pronto quando". São **duas por pessoa, no mínimo**.

**Como assumir:** abra a issue, coloque seu nome como **responsável** (Assignees) e comente "assumi". Dentro da equipe vocês combinam quem pega o quê. Ninguém pega uma terceira tarefa antes de todo mundo ter as suas duas.

### 🐦 Gavião (Nicolas, Rafael): backend e painel admin

Vocês cuidam de tudo o que a equipe da UNAMA usa para cadastrar e acompanhar o conteúdo. Mexem em `backend/` e em `frontend/js/analytics.js`.

**#4 · Admin do conteúdo com prévia e validação de arquivos**
- Mostrar prévia da imagem, do áudio e do vídeo na tela de edição.
- Validar tipo e tamanho: modelo `.glb` até 10 MB, áudio `.mp3` ou `.mp4` até 5 MB, vídeo `.mp4` ou `.webm` até 20 MB, imagem `.jpg` ou `.png`.
- Mensagens de erro em português, dizendo o que está errado e o limite.
- Alvo inativo aparece destacado na lista.
- *Arquivos:* `backend/ar/admin.py`, `backend/ar/validators.py`, `backend/ar/tests.py`.
- *Pronto quando:* upload inválido é recusado com mensagem clara; a prévia aparece com os dados do `seed`; testes passam.

**#5 · Perfil "Editor" com permissão limitada e histórico**
- Criar o grupo `Editor`, com permissão **só** sobre alvos e conteúdos AR (não mexe em usuários).
- Comando `make editor` que cria um usuário Editor (pede nome e senha; **sem senha fixa**).
- Mostrar no admin o histórico de quem criou ou alterou cada item (o `LogEntry` do Django já registra).
- *Pronto quando:* o Editor entra, cadastra conteúdo e **não vê** a seção de usuários; teste de permissão passa.

**#6 · API de eventos de uso e módulo `analytics.js`**
- Modelo `Evento` (alvo, tipo, data e hora) com migration.
- `POST /api/v1/ar/eventos/` exatamente como no contrato (seção 2 deste guia): 201, 400, 429, sem login.
- `frontend/js/analytics.js` exportando `registrarEvento(targetIndex, tipo)`: usa `fetch` e **falha em silêncio**.
- Teste do módulo com `node --test` (simule o `fetch`).
- *Pronto quando:* os casos 201, 400 e 429 têm teste; `registrarEvento` com a API fora não gera erro. **Não mexa em `page_AR.html`.**

**#7 · Estatísticas no admin com exportação CSV** *(usa o `Evento` da #6, mesma equipe)*
- Tela no admin com reconhecimentos por alvo e por dia (últimos 30 dias).
- Botão que exporta em CSV.
- Comando que gera eventos falsos para a tela não ficar vazia em desenvolvimento.
- *Pronto quando:* contagem correta (teste), CSV com cabeçalho e dados certos.

### 🦉 Coruja (Adriano, Alexandre): entrada e páginas estáticas

Vocês cuidam de tudo o que acontece **antes** da experiência AR e ao redor dela. Mexem em `frontend/js/camera-guard.js` e em **páginas novas** de `frontend/pages/`, mais a landing. **Não mexem em `page_AR.html`.**

**#8 · `camera-guard.js`: verificar se a câmera pode ser usada**
- Criar `frontend/js/camera-guard.js` exportando `checarCamera()` assíncrona, devolvendo `{ ok, motivo }`.
- Motivos: `ok`, `sem-https`, `sem-suporte`, `permissao-negada`, `sem-camera`, `erro`.
- Só verifica, **não mostra nada na tela**. Pare as faixas da câmera depois de testar.
- Testes com `node --test` simulando `navigator.mediaDevices` e `location`.
- *Pronto quando:* os 6 motivos estão cobertos por teste; nenhuma câmera fica ligada depois da checagem.

**#9 · Página de erro da câmera com instruções por aparelho**
- Criar `frontend/pages/erro-camera.html`, que recebe o motivo na URL: `?motivo=permissao-negada`.
- Texto e passo a passo próprios para cada motivo, com instruções separadas para **iPhone (Safari)** e **Android (Chrome)**.
- Botão "Tentar de novo" (volta para `page_AR.html`) e botão para a página inicial.
- Motivo desconhecido ou ausente mostra a mensagem genérica.
- *Pronto quando:* cada motivo tem texto próprio e funciona em 360 px de largura; segue o visual da landing.

**#10 · Landing: o que a pessoa encontra e acessibilidade**
- Nova seção "O que você vai encontrar" com os 3 tipos de conteúdo (3D, áudio, vídeo).
- Acessibilidade: contraste AA, foco visível no teclado, `alt` nas imagens, hierarquia de títulos.
- Tags de compartilhamento (título, descrição, imagem) para a prévia no WhatsApp e no Instagram.
- Mantenha o visual da marca; sugira melhorias no PR, com **antes e depois**.
- *Pronto quando:* a auditoria de acessibilidade do navegador não tem erro crítico (anexe a captura); a prévia do link aparece certa (anexe).

**#11 · Página de marcadores para imprimir e instalação como app (PWA)**
- `frontend/pages/marcadores.html`: galeria das imagens de `data/content.json`, com botão Imprimir e CSS de impressão em A4 sem cortar.
- `manifest.webmanifest` e ícones, para a landing ser instalável.
- Lighthouse mobile na landing com **90 ou mais** em Desempenho e Acessibilidade.
- *Pronto quando:* a galeria lê o JSON (sem nome de imagem fixo no HTML); imprime em A4 (anexe o PDF); relatório do Lighthouse anexado.

### 🦅 Falcão (Renan, Edgar, Tiago): experiência AR

Vocês são o coração do projeto: a página que o celular abre e reconhece as imagens. São donos de `frontend/pages/page_AR.html` e dos módulos de AR em `frontend/js/`. **Durante a sprint, usem `data/content.json`, não a API real.**

Os módulos e o que cada um exporta (combinados para vocês trabalharem em paralelo):

| Módulo | Exporta |
|---|---|
| `content.js` | `carregarConteudos()` → lista no formato do contrato (tenta a API, cai para o JSON; timeout 3 s) |
| `scene.js` | `montarCena(conteudos)` → cria um `<a-nft>` por item; dispara os eventos abaixo |
| `media.js` | `criarMidia(conteudo)` → `{ tocar(), parar() }` |
| `model.js` | `criarModelo(conteudo)` → entidade A-Frame com escala, rotação e animação |
| `ui.js` | `iniciarUI()` → escuta os eventos e mostra rótulo, Instagram e estados |
| `calibrar.js` | modo `?debug=1` |

**Eventos** que o `scene.js` dispara em `document`: `ar:encontrado` e `ar:perdido`, com `detail: { targetIndex, conteudo }`. O `ui.js` escuta esses eventos. É assim que os módulos conversam sem depender um do outro.

**#12 · `content.js`: carregar o conteúdo da API com fallback**
- `carregarConteudos()` tenta `GET /api/v1/ar/conteudos/`; se falhar ou passar de 3 s, usa `data/content.json`.
- Valida o formato; item inválido é descartado com aviso no console.
- Testes com `node --test` simulando `fetch`: API ok, API fora, API lenta, item inválido.
- *Pronto quando:* com o backend desligado a lista vem do JSON; os 4 testes passam. Use `fetch`, nunca axios.

**#13 · `scene.js` e `page_AR.html` dirigidos por dados** *(usa a #12, mesma equipe)*
- `montarCena(conteudos)` cria um `<a-nft>` por item, usando o campo `nft` como `url`.
- Dispara `ar:encontrado` e `ar:perdido`.
- Reescrever `page_AR.html` para usar os módulos: **sem alvo fixo** e sem `<script>` inline novo. Os módulos das outras tarefas se encaixam depois.
- Preservar: `<a-assets>` como filho direto de `<a-scene>` e o desbloqueio de áudio no primeiro toque.
- *Pronto quando:* adicionar um item no JSON cria o alvo **sem editar o HTML**; os 3 alvos atuais continuam sendo reconhecidos (teste em celular).

**#14 · `media.js`: áudio e vídeo com desbloqueio e fallback**
- `criarMidia(conteudo)` → `{ tocar(), parar() }`. Cuida de `audio` e `video` (qualquer um pode ser `null`).
- Desbloqueio no primeiro toque e **botão de fallback** quando o navegador recusar o autoplay.
- `parar()` pausa tudo e volta ao início. **Preserve o comportamento atual** (veja o script de `page_AR.html`).
- *Pronto quando:* funciona em iPhone (Safari) e Android (Chrome); conteúdo sem áudio e sem vídeo não gera erro. Não reescreva `page_AR.html`: isso é da #13.

**#15 · `model.js`: modelo 3D com escala, rotação e animação**
- `criarModelo(conteudo)` devolve a entidade A-Frame com o `.glb`, a escala e a rotação do conteúdo e `animation-mixer`.
- Se `modelo_3d` for `null`, devolve `null` sem erro.
- Estado de carregamento (o `.glb` tem 3,9 MB) e de erro de rede, com aviso na tela.
- *Pronto quando:* o personagem atual aparece igual ao de hoje; falha de rede mostra aviso e **não trava a câmera**.

**#16 · `ui.js`: rótulo, Instagram e estados**
- `iniciarUI()` escuta `ar:encontrado` e `ar:perdido`.
- Mostra o `rotulo` e um botão para o `instagram_url` (some se vazio).
- Estados visíveis: procurando, encontrado, perdido. Botão de ajuda com dicas (luz, distância, imagem inteira no quadro).
- Layout para 360 px, sem cobrir o centro da câmera.
- *Pronto quando:* eventos simulados mudam a tela corretamente; legível e tocável em tela pequena.

**#17 · Modo de calibração e testes em celulares reais**
- `calibrar.js`: com `?debug=1` mostra FPS, `target_index` reconhecido e **sliders** de escala e rotação, e um botão que **copia o JSON** ajustado.
- Testar em **pelo menos 2 celulares** (um iPhone e um Android, se possível).
- Escrever `docs/TESTES-DISPOSITIVOS.md`: aparelho, sistema, navegador, o que funcionou, o que falhou, FPS médio.
- Abrir uma issue (bug) para cada falha, com aparelho e passo a passo.
- *Pronto quando:* o modo debug só aparece com `?debug=1`; o JSON copiado cola no admin sem edição; relatório com 2 aparelhos e lista de bugs.

### E a ligação entre as equipes?

**É do Luiz.** Nos 2 dias de fechamento ele liga o `camera-guard` (Coruja), o `analytics` (Gavião) e a página de erro na `page_AR.html` (Falcão). Por isso Gavião e Coruja **não** mexem nesse arquivo: entregam o módulo isolado, testado.

---

## 8. Como trabalhar: do código ao merge

### Passo a passo

1. **Atualize a `dev`:**
   ```bash
   git checkout dev
   git pull
   ```
2. **Crie sua branch** com um nome que diga a tarefa:
   ```bash
   git checkout -b feat/camera-guard
   ```
   Padrão: `feat/...` (funcionalidade), `fix/...` (correção), `docs/...`, `chore/...`.
3. **Programe e faça commits pequenos**, em português, no imperativo, uma ideia por commit:
   ```bash
   git add arquivo1 arquivo2
   git commit -m "adiciona verificação de HTTPS na checagem da câmera"
   ```
4. **Antes de abrir o PR**, confira tudo:
   ```bash
   make lint                  # estilo do código do back
   make test                  # testes do back
   cd frontend && npm test    # testes do front
   ```
5. **Suba a branch e abra o PR para a `dev`** (nunca para a `main`):
   ```bash
   git push -u origin feat/camera-guard
   ```
   No GitHub, abra o PR, **preencha o template** e escreva `Closes #<número da issue>` (a issue fecha sozinha no merge).
6. **Peça review a alguém de OUTRA equipe**, no grupo.
7. **Responda os comentários** fazendo novos commits na mesma branch. Não resolva a conversa do revisor por ele.
8. **Aprovado:** faça o merge (squash) e apague a branch.

### O template do PR

Tem 4 partes: **O que muda** (1 ou 2 frases), **Como testar** (passos para o revisor reproduzir; se mexeu no AR, diga em qual celular testou), **Depende de** (outro PR ou migration que precisa entrar antes; "Nada" se não houver) e o **checklist**.

### Se der conflito

Conflito acontece quando duas pessoas mexem na mesma linha. Se aparecer no seu PR: `git checkout dev && git pull`, volte para a sua branch, `git merge dev`, resolva os trechos marcados com `<<<<<<<`, rode os testes de novo e faça push. Não sabe resolver? Peça ajuda **antes** de apagar código dos outros.

### Migrations (Gavião)

Mudou um modelo? `make makemigrations` e **commite o arquivo gerado**. Se duas pessoas criarem migration na mesma app em PRs paralelos, vão conflitar: quem fizer o merge depois renumera. Avise no campo "Depende de".

---

## 9. Os 5 dias da sprint

A sprint tem **5 dias de trabalho de vocês**. Depois, o Luiz tem 2 dias para revisar, corrigir e integrar. O Luiz confirma no grupo a data de início.

| Dia | O que acontece |
|---|---|
| **1** | Preparar a máquina (seção 5), ler os documentos, **assumir suas 2 tarefas** na issue e **avisar no grupo** qual pegou |
| **2 e 3** | Desenvolver. **No fim do dia 3, poste no grupo** um print ou vídeo curto do que já **roda no navegador** (não só o código). É para achar problema de integração cedo. |
| **4** | **Todos os PRs abertos e revisados** por alguém de outra equipe. **Revisar também é tarefa.** |
| **5** | Ajustes finais e merge na `dev` |

**Merge na `dev` ao longo da sprint**, não tudo no último dia.

**Se atrasar:** avise no grupo **antes** do prazo, dizendo o que falta. Atraso avisado a gente resolve; sumiço, não.

---

## 10. Como fazer um bom review

Revisar o PR de outra equipe é uma das partes que mais ensina, e **é obrigatório**. Na última sprint do Veloz Board, ninguém revisou ninguém e os defeitos só apareceram no fim. Não repita isso.

Faça assim:

1. **Rode a branch**, não só leia: `git fetch && git checkout feat/nome-da-branch` e suba o projeto.
2. **Teste o "Pronto quando"** da issue, no navegador (e no celular, se for AR).
3. **Leia o diff** do começo ao fim. Comente o que **não entendeu**: se você não entendeu, o próximo também não vai entender.
4. Confira: o PR mexeu só nos arquivos da issue? Tem teste? Tem senha ou chave no código? Quebrou o que já funcionava?
5. **Aprove só se você faria o merge**. Se tiver dúvida, peça mudança. Pedir mudança com educação e motivo não é briga: é o trabalho.

---

## 11. Regras que não mudam

- **Ninguém dá push direto na `dev` nem na `main`.** Só por PR. (O push direto já causou problema no outro projeto.)
- **PR é sempre para a `dev`.** Só o Luiz leva a `dev` para a `main`.
- Seu PR mexe **só nos arquivos listados na sua issue**. Precisou de outro? Faça só o mínimo e avise no PR.
- **`page_AR.html` é da Falcão.** Gavião e Coruja não mexem nele.
- **Sem segredo no código:** nada de senha, chave, token ou `.env` no repositório. Nem em comentário, nem em teste.
- **Use `fetch()` nativo.** Não instale axios nem biblioteca nova sem perguntar ao Luiz.
- **O front não tem build.** Não crie `package.json` de bundler, Vite, Webpack ou parecido. São arquivos que o navegador lê direto. (O `frontend/package.json` que existe serve só para rodar os testes.)
- **Nada fixo no código:** URL, nome de sala, caminho de arquivo e texto de conteúdo vêm da API ou do JSON.
- **Todo endpoint novo tem teste.** Toda função com regra (um `if`, um limite, uma validação) tem teste.
- **Contrato só o Luiz muda**, no mesmo PR dos dois lados (back, front, JSON e documentação).
- **Não apague código dos outros nem o que você não entendeu.** Pergunte.

---

## 12. Quando uma tarefa está pronta

Seu PR só está pronto quando **todos** estes pontos são verdade:

- ✅ Você **abriu o resultado no navegador** (e **no celular**, se mexeu no AR) e conferiu o "Pronto quando" da issue.
- ✅ `make lint`, `make test` e `npm test` passam.
- ✅ O template do PR está preenchido, com `Closes #N`.
- ✅ Alguém de **outra equipe** testou e aprovou.
- ✅ Você sabe explicar o que fez.

**"Funciona no meu código" não é pronto. "Funcionou rodando" é pronto.** Na primeira sprint do Veloz Board, cada um testou só a sua parte e o arrastar de cartões não funcionou no fim.

---

## 13. Como pedir ajuda

1. **Procure primeiro:** neste guia, no `README.md` e nos documentos `docs/ARQUITETURA.md` e `docs/CONTRATOS.md` do repositório.
2. **Dúvida da tarefa:** comente **na issue** (a resposta fica registrada para todos).
3. **Travou ou deu erro:** mande no grupo **o erro escrito** (copie o texto, não só "não funciona"), **o que você já tentou** e **o nome da sua branch**. Print do terminal ajuda.
4. **Contrato errado ou faltando algo:** avise o Luiz. Não invente o formato por conta própria.
5. **Vai atrasar:** avise no grupo antes do prazo.

---

## 14. Problemas comuns e soluções

| Problema | O que fazer |
|---|---|
| `docker compose` não funciona ou diz que o daemon não responde | O **Docker Desktop** precisa estar aberto e rodando |
| "port is already allocated" (porta ocupada) | Algo já usa a porta 8080, 8443, 8000 ou 9001. Feche o programa ou rode `docker compose down` |
| O site abre mas a API dá erro | Rode `docker compose logs backend` e leia a última mensagem |
| `make` não é reconhecido (Windows) | Use o comando equivalente da tabela da seção 5 |
| O navegador avisa "conexão não é particular" | É o certificado local de desenvolvimento. Aceite e continue |
| A câmera não abre | Só funciona em HTTPS (`https://localhost:8443`) e depois de você liberar a permissão |
| A câmera não abre no celular | Veja a seção 6; confirme a mesma rede Wi-Fi e a porta 8443 liberada no firewall |
| O áudio não toca sozinho no celular | É o navegador bloqueando autoplay. O código já trata (toque na tela e botão de fallback). Preserve isso |
| Mudei o modelo (Django) e deu erro de tabela | Falta migration: `make makemigrations` e `make migrate` |
| Os dados sumiram | Você rodou `docker compose down -v` (apaga os volumes). Rode `seed_demo` de novo |
| O `npm test` falha na minha máquina e passa no CI | Confira a versão do Node (`node --version`); o projeto usa Node 22 |
| O MinIO não sobe | Confira se `S3_ACCESS_KEY` e `S3_SECRET_KEY` estão no seu `.env` (copie de novo do `.env.example`) |
| Quero começar do zero | `docker compose down -v`, depois repita o passo a passo da seção 5 |

---

## 15. Glossário

| Termo | O que é |
|---|---|
| **AR / WebAR** | Realidade aumentada / realidade aumentada no navegador, sem instalar app |
| **Alvo / marcador / target** | A imagem que a câmera reconhece |
| **`target_index`** | O número do alvo (0, 1, 2...) usado para buscar o conteúdo |
| **NFT** | Modo do AR.js que reconhece imagens naturais (não tem relação com criptoativos). Usa 3 arquivos por imagem: `.fset`, `.fset3`, `.iset` |
| **`.glb`** | Formato de arquivo de modelo 3D |
| **API** | O "garçom": o site pede, o backend responde, em JSON |
| **JSON** | Formato de texto para trocar dados entre sistemas |
| **Endpoint** | Um endereço da API (`/api/v1/ar/conteudos/`) |
| **Backend / Frontend** | O servidor / o que o celular abre |
| **Django / DRF** | O framework Python do backend / a parte dele que faz APIs |
| **Migration** | Arquivo que descreve uma mudança nas tabelas do banco |
| **Seed** | Comando que cadastra dados de exemplo no banco |
| **Docker / container** | Programa que roda cada peça (banco, backend...) isolada e igual em toda máquina |
| **HTTPS** | Conexão segura. A câmera do navegador exige |
| **Branch** | Uma linha separada de trabalho no Git |
| **PR (Pull Request)** | O pedido para juntar sua branch na `dev`, com review |
| **Merge** | Juntar o código aprovado na `dev` |
| **Review** | Alguém lê e testa o seu código antes do merge |
| **CI** | Verificação automática (lint e testes) que roda no PR |
| **Lint** | Verificação de estilo e erros comuns do código |
| **Sprint** | O ciclo de trabalho de 5 dias |
| **Tech lead** | Quem decide a arquitetura, revisa e integra (Luiz) |

---

**Boa sprint.** Comece pelo dia 1: prepare a máquina, assuma suas duas tarefas e avise no grupo qual pegou.
