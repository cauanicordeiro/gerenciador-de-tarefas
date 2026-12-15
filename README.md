<div align="center">

# Gerenciador de Tarefas em Times

**API REST para organizar tarefas por time, com autenticação, permissões e histórico completo de alterações.**

`Node.js` · `TypeScript` · `Express` · `Prisma` · `PostgreSQL` · `Zod` · `Jest`

Projeto do nível 10 (Node.js) da formação FullStack da Rocketseat, feito por **caucode_** 💛

🔗 **Deploy:** https://devchat.alwaysdata.net/tarefas — health check em https://devchat.alwaysdata.net/tarefas/health

</div>

---

## Sobre o projeto

Uma API de gerenciamento de tarefas em times, pensada como um produto real de colaboração:

- **Autenticação com JWT** e dois perfis: `admin` e `member`
- **Times** gerenciados por administradores, com entrada e saída de membros
- **Tarefas** com status (`pending`, `in_progress`, `completed`), prioridade (`low`, `medium`, `high`) e responsável
- **Histórico de alterações**: toda mudança em uma tarefa vira um registro auditável (campo, valor antigo, valor novo, quem alterou e quando)
- **Permissões por pertencimento**: um `member` só enxerga e edita tarefas dos times dos quais participa; tarefas só podem ser atribuídas a membros do time
- **Filtros** por status, prioridade, time e responsável
- **Testes automatizados** (22 testes) cobrindo autenticação, permissões, CRUDs, filtros e histórico

## Tecnologias

| Camada | Ferramentas |
| --- | --- |
| Runtime e linguagem | Node.js 20+ · TypeScript |
| API | Express · Zod (validação) · JWT (jsonwebtoken) · bcryptjs |
| Banco de dados | PostgreSQL · Prisma ORM (migrations versionadas) |
| Testes | Jest · Supertest · SQLite (banco de testes) |
| Infra | Docker (multi-stage) · docker-compose |
| Deploy | alwaysdata · GitHub Actions |

## Como rodar

### Com Docker (recomendado)

```bash
docker compose up --build
```

Sobe o PostgreSQL e a API em `http://localhost:3333`, já aplicando as migrations.

### Localmente

Pré-requisitos: Node.js 20+ e um PostgreSQL rodando.

```bash
npm install
cp .env.example .env        # ajuste DATABASE_URL e JWT_SECRET
npx prisma migrate dev      # cria as tabelas
npm run prisma:seed         # usuários e tarefas de exemplo
npm run dev
```

O seed cria três usuários (senha `123456` para todos):

| E-mail | Perfil |
| --- | --- |
| `admin@caucode.dev` | admin |
| `ana@caucode.dev` | member |
| `bruno@caucode.dev` | member |

### Testes

```bash
npm test
```

A suíte roda contra um banco SQLite temporário (schema espelhado em `prisma/schema.test.prisma`), então não precisa de PostgreSQL para testar.

## Deploy

API publicada na [alwaysdata](https://www.alwaysdata.com) (plano gratuito):

- **URL pública:** https://devchat.alwaysdata.net/tarefas
- **Health check:** https://devchat.alwaysdata.net/tarefas/health
- **Banco:** PostgreSQL hospedado na alwaysdata — migrations e seed são aplicados a cada deploy
- **Pipeline:** GitHub Actions (`.github/workflows/deploy-alwaysdata.yml`) — build, migrations, seed e publicação a cada push na `main`

Como a hospedagem entrega o caminho completo (`/tarefas/...`), em produção a API é montada sob o prefixo `/tarefas` pelo `deploy-wrapper.cjs`. Localmente nada muda: `npm run dev` continua servindo na raiz.

## Endpoints

Base em produção: `https://devchat.alwaysdata.net/tarefas` · Base local: `http://localhost:3333` · Autenticação: header `Authorization: Bearer <token>` (exceto cadastro, login e health).

| Método | Rota | Quem pode | Descrição |
| --- | --- | --- | --- |
| GET | `/health` | público | Saúde do serviço |
| POST | `/users` | público | Cadastra usuário (`role`: `admin` ou `member`) |
| POST | `/sessions` | público | Login, retorna o JWT |
| POST | `/teams` | admin | Cria um time |
| GET | `/teams` | autenticado | Lista times (member: só os dele) |
| GET | `/teams/:id` | admin ou membro | Detalhes do time com membros |
| PUT | `/teams/:id` | admin | Atualiza nome/descrição |
| DELETE | `/teams/:id` | admin | Exclui o time (e suas tarefas) |
| POST | `/teams/:id/members` | admin | Adiciona membro (`{ userId }`) |
| DELETE | `/teams/:id/members/:userId` | admin | Remove membro |
| POST | `/tasks` | membro do time | Cria tarefa |
| GET | `/tasks` | autenticado | Lista com filtros `?status=&priority=&teamId=&assignedToId=` |
| GET | `/tasks/:id` | membro do time | Detalhes da tarefa |
| PUT | `/tasks/:id` | membro do time | Atualiza campos (gera histórico) |
| DELETE | `/tasks/:id` | membro do time | Exclui a tarefa |
| GET | `/tasks/:id/history` | membro do time | Histórico de alterações |

### Exemplo de uso

```bash
# Login
TOKEN=$(curl -s -X POST http://localhost:3333/sessions \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@caucode.dev","password":"123456"}' | jq -r .token)

# Criar um time
curl -X POST http://localhost:3333/teams \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"name":"Time Mobile","description":"App novo"}'

# Criar uma tarefa (troque TEAM_ID e USER_ID)
curl -X POST http://localhost:3333/tasks \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Desenhar a tela inicial","teamId":"TEAM_ID","priority":"high","assignedToId":"USER_ID"}'

# Mudar o status e ver o histórico
curl -X PUT http://localhost:3333/tasks/TASK_ID \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"in_progress"}'

curl http://localhost:3333/tasks/TASK_ID/history -H "Authorization: Bearer $TOKEN"
```

Erros seguem o formato `{ "status": 400, "message": "..." }` (validações incluem `issues` com campo e mensagem).

## Decisões técnicas

- **Histórico transacional**: criar/atualizar uma tarefa e gravar o histórico acontecem na mesma transação do Prisma — nunca existe alteração sem registro, nem registro sem alteração. Só campos que realmente mudaram geram histórico.
- **Autorização em duas camadas**: middleware de perfil (`admin` gerencia times) + checagem de pertencimento ao time em cada acesso a tarefas. A listagem de tarefas já nasce filtrada pelos times do usuário.
- **Responsável precisa ser do time**: atribuir uma tarefa a quem não participa do time retorna 400.
- **Validação com Zod em tudo**: body, params e query são validados por schemas; o ambiente (`DATABASE_URL`, `JWT_SECRET`) também é validado na subida.
- **Dois schemas Prisma, mesmos modelos**: `schema.prisma` (PostgreSQL) para produção e `schema.test.prisma` (SQLite) para os testes rodarem em qualquer máquina, sem Docker. `role`, `status` e `priority` são strings validadas na aplicação, o que mantém os dois bancos equivalentes.
- **Senhas com bcrypt** e mensagem de login genérica (não revela se o e-mail existe).
- **Docker multi-stage**: imagem final só com dependências de produção e o client do Prisma; o container aplica `prisma migrate deploy` antes de subir.

## Estrutura

```
src/
  controllers/    # camada HTTP (req/res)
  services/       # regras de negócio (auth, times, tarefas + histórico)
  middlewares/    # autenticação JWT, autorização admin, validação e erros
  schemas/        # schemas Zod de entrada
  lib/            # Prisma client, constantes e AppError
  routes.ts       # mapa de rotas
  app.ts          # app Express (usado também nos testes)
  server.ts       # entrada do servidor
prisma/
  schema.prisma       # PostgreSQL (produção)
  schema.test.prisma  # SQLite (testes)
  migrations/         # migrations versionadas
  seed.ts             # dados de exemplo
tests/            # Jest + Supertest (auth, times, tarefas)
```

---

<div align="center">

Feito com 💛 por **caucode_** — códigos, energético e vida real ☕

</div>
