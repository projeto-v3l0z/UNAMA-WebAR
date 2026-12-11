# UNAMA WebAR · Comece aqui

Leia este arquivo inteiro antes de começar. Ele substitui a reunião: tem tudo o que você precisa saber, na ordem em que vai precisar.

## 1. O que estamos construindo

Uma experiência de **realidade aumentada que roda no navegador do celular**, sem instalar app. A pessoa aponta a câmera para uma imagem da UNAMA (um cartaz, por exemplo) e aparece conteúdo em cima dela: um personagem 3D, um áudio, um vídeo e o link do Instagram da UNAMA.

Quem cadastra imagens e conteúdos é a equipe da UNAMA, por um **painel admin**, sem mexer em código. Por isso o sistema tem duas partes que conversam:

```
Celular (site AR)  ──pede o conteúdo──▶  Backend Django (API + painel admin)
   frontend/                                 backend/
```

Hoje já existe uma versão funcionando com 3 imagens fixas no código. Na Sprint 1 vamos transformar isso em algo de verdade: o site passa a ler o conteúdo da API, o painel fica completo e a experiência fica robusta no celular.

Leia também (10 minutos): [ARQUITETURA.md](ARQUITETURA.md) e [CONTRATOS.md](CONTRATOS.md).

## 2. As equipes e as tarefas

As equipes são as mesmas do Veloz Board. **Nenhuma tarefa espera outra equipe.** Tudo o que cruza a fronteira entre equipes está escrito em [CONTRATOS.md](CONTRATOS.md), com dados de exemplo prontos. Dentro da sua equipe, uma tarefa pode depender de outra.

Cada tarefa é uma **issue** no GitHub, com o que fazer, os arquivos que você pode mexer e o "pronto quando". Duas por pessoa, no mínimo.

### 🐦 Gavião (Nicolas, Rafael): backend e painel admin
| Issue | Tarefa |
|---|---|
| #4 | Admin com prévia de imagem, áudio e vídeo e validação de tipo e tamanho dos arquivos |
| #5 | Perfil "Editor": só mexe em conteúdo, com histórico de quem alterou |
| #6 | API de eventos de uso (quantas vezes cada imagem foi reconhecida) e o módulo `analytics.js` |
| #7 | Estatísticas no admin com exportação em CSV (usa o que a #6 criou) |

### 🦉 Coruja (Adriano, Alexandre): entrada e páginas estáticas
| Issue | Tarefa |
|---|---|
| #8 | `camera-guard.js`: verificar se a câmera pode ser usada |
| #9 | Página de erro da câmera, com instruções para iPhone e Android |
| #10 | Landing: seção "o que você vai encontrar", acessibilidade e prévia ao compartilhar o link |
| #11 | Página de marcadores para imprimir, instalação como app (PWA) e Lighthouse 90+ |

### 🦅 Falcão (Renan, Edgar, Tiago): experiência AR
| Issue | Tarefa |
|---|---|
| #12 | `content.js`: ler conteúdo da API, com fallback para o JSON |
| #13 | `scene.js` e `page_AR.html` dirigidos por dados (usa a #12) |
| #14 | `media.js`: áudio e vídeo com desbloqueio e fallback |
| #15 | `model.js`: modelo 3D com escala, rotação e animação |
| #16 | `ui.js`: rótulo, Instagram e estados da experiência |
| #17 | Modo de calibração e testes em celulares de verdade |

**Quem pega o quê:** dentro da equipe, vocês combinam. Ao começar, coloque seu nome como **responsável** na issue. Quem já tem duas tarefas não pega a terceira antes de todo mundo ter as suas.

## 3. Preparando a máquina (faça no dia 1)

Você precisa de: **Git**, **Docker Desktop** (aberto e rodando) e um editor de código. `make` ajuda mas não é obrigatório.

```bash
git clone https://github.com/projeto-v3l0z/UNAMA-WebAR.git
cd UNAMA-WebAR
git checkout dev
cp .env.example .env
docker compose up --build -d
docker compose exec backend python manage.py seed_demo
docker compose exec backend python manage.py createsuperuser
```

Com `make`: `make up`, `make seed` e `make superuser`.

O que abrir para conferir:

| O quê | Endereço |
|---|---|
| Site | http://localhost:8080 |
| Site em HTTPS (necessário para a câmera) | https://localhost:8443 |
| Painel admin | http://localhost:8080/admin/ |
| Documentação da API | http://localhost:8080/api/docs/ |

Se algo não subir, **antes de pedir ajuda**: confira se o Docker Desktop está aberto, se as portas 8080 e 8443 estão livres, e rode `docker compose logs` para ver o erro. Mande o erro **escrito** no grupo, não só "não funciona".

### Testar no celular

A câmera só abre em HTTPS. Com o celular na **mesma rede Wi-Fi** do PC:
1. No PC, descubra o IPv4 (`ipconfig` no Windows).
2. No celular abra `https://<IP do PC>:8443/pages/page_AR.html`.
3. O navegador avisa que o certificado não é confiável (é o certificado local). Aceite e continue.
4. Libere a câmera e aponte para as imagens que estão em `frontend/assets/images/`, abertas na tela do PC.

Se o firewall do Windows bloquear, libere a porta 8443 para a rede privada.

## 4. Como trabalhar (o fluxo de todo dia)

1. **Sempre** comece da `dev` atualizada: `git checkout dev && git pull`.
2. Crie sua branch: `git checkout -b feat/nome-da-tarefa` (ex.: `feat/camera-guard`).
3. Faça commits pequenos, em português, no imperativo: `adiciona verificação de HTTPS`.
4. Antes de abrir o PR:
   ```bash
   make lint     # (ou: docker compose exec backend ruff check .)
   make test     # testes do back
   cd frontend && npm test   # testes do front
   ```
5. Abra o PR **para a `dev`** (nunca para a `main`), preencha o template e escreva `Closes #<número da issue>`.
6. **Peça review a alguém de outra equipe.** Quem revisa: rode a branch, leia o diff, comente o que não entendeu.
7. Aprovado: faça o merge (squash) e apague a branch.

### Regras que não mudam
- **Ninguém dá push direto na `dev` nem na `main`.** Só por PR.
- Seu PR mexe **só nos arquivos listados na sua issue**. Precisou mexer em outro? Só o mínimo e avise no PR.
- `page_AR.html` é da Falcão. Gavião e Coruja **não** mexem nele: a ligação entre as peças é do Luiz.
- Se seu PR depende de outro PR ou cria migration, escreva no campo "Depende de" do template.
- **Sem segredo no código**: nada de senha, chave ou `.env` no repositório.
- Use `fetch()` nativo. Não instale axios nem biblioteca nova sem perguntar.
- O front **não tem build**: são arquivos que o navegador lê direto. Não crie `package.json` nem bundler.

## 5. Os 5 dias da sprint

A sprint tem **5 dias de trabalho de vocês**. Depois o Luiz revisa, corrige e integra.

| Dia | O que acontece |
|---|---|
| 1 | Preparar a máquina, ler os documentos, escolher e assumir suas tarefas na issue |
| 2 e 3 | Desenvolver. **No fim do dia 3, poste no grupo** um print ou vídeo curto do que já roda no navegador. É para achar problema de integração cedo. |
| 4 | **Todos os PRs abertos e revisados** por alguém de outra equipe. Revisar também é tarefa. |
| 5 | Ajustes finais e merge na `dev`. |

Merge na `dev` ao longo da sprint, não tudo no último dia.

## 6. Pronto quando

Seu PR só está pronto se:
- Você **abriu o resultado no navegador** (e, se mexeu no AR, **no celular**) e conferiu o "Pronto quando" da issue.
- Os testes e o lint passam.
- O template do PR está preenchido, com `Closes #N`.
- Alguém de outra equipe aprovou.

"Funciona no meu código" não é pronto: **funcionou rodando** é pronto. Na Fase 1 do Veloz Board o drag não funcionava porque cada um testou só a sua parte.

## 7. Como pedir ajuda

- Dúvida de contrato ou de arquitetura: leia [CONTRATOS.md](CONTRATOS.md) e [ARQUITETURA.md](ARQUITETURA.md) primeiro.
- Dúvida da tarefa: comente **na issue**, para a resposta ficar registrada.
- Travou: mande no grupo **o erro escrito, o que você já tentou e a branch**.
- O contrato está errado ou faltando algo? Avise o Luiz. Só o tech lead muda contrato, e muda no mesmo PR dos dois lados.

## 8. Dicas para não perder tempo

- Quer testar o front sem a API? Ele cai sozinho para `frontend/data/content.json` (é o mesmo formato).
- A câmera do notebook funciona para testar o fluxo no PC, em `https://localhost:8443`. Para calibrar o 3D, só celular de verdade serve.
- O navegador do celular **bloqueia áudio automático**. O código atual já trata isso (desbloqueio no primeiro toque e botão de fallback). Preserve esse comportamento.
- Não apague o que não entendeu em `page_AR.html`: pergunte.
