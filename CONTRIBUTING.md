# Como contribuir

## Branches

Sempre a partir da `dev` atualizada, no padrão `tipo/nome-tarefa`: `feat/api-alvos`, `fix/audio-ios`, `docs/readme`, `chore/deps`.

A `main` e a `dev` não recebem commit direto. **PR é sempre para a `dev`.** Só o tech lead leva a `dev` para a `main`.

## Commits

Curtos, no imperativo, em português. Prefixo opcional: `feat:`, `fix:`, `docs:`, `chore:`. Um commit, uma ideia.

## Fluxo de PR

1. Abra o PR cedo, pequeno e com o template preenchido (`Closes #N`).
2. CI verde: ruff, migrations em dia, testes do back e do front e `docker compose config`.
3. Mudou o AR? Teste num celular de verdade e diga qual no PR.
4. Cada PR é revisado por **alguém de outra equipe**. Revisor: rode a branch, leia o diff, comente o que não entendeu.
5. Depende de outro PR ou de migration? Escreva em "Depende de". PR empilhado sem aviso volta.
6. Aprovado e verde: a equipe autora faz o merge (squash) e apaga a branch.

## Antes de abrir o PR

```bash
make lint
make test
cd frontend && npm test   # contrato do JSON
```

## Regras

- Sem segredo, chave ou `.env` no repositório.
- Sem URL, nome de sala ou conteúdo fixo no código: vem da API.
- Todo endpoint novo tem teste.
- Migration nova: `make makemigrations` e commite o arquivo. Duas migrations na mesma app em PRs paralelos conflitam: quem mergear depois renumera.
