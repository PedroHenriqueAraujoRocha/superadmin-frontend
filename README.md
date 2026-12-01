# Easy Eats: Painel Super Admin

Painel web interno da equipe Easy Eats. Com ele a equipe administra **clientes** (empresas), os **estabelecimentos** de cada cliente e o produto/plano que cada um usa, **categorias**, **produtos/planos** e **usuários** do painel.

Feito com Angular 21 (standalone components, signals e o novo control flow), Angular Material 3 e TypeScript em modo `strict`. A especificação completa (requisitos, design e tarefas) está em `api-product/.kiro/specs/superadmin-frontend/`.

## Como o painel conversa com os serviços

```
Navegador ──► Painel (:4200)
                │  /api/**  (mesma origem: não precisa de CORS)
                ▼
          proxy do Angular (dev) / nginx (Docker)
                │
                ▼
          Gateway = serviço base (:8080)  ── valida o token JWT
                │  remove o prefixo /api/{serviço}
     ┌──────────┼──────────────┐
     ▼          ▼              ▼
  user :8081  product :8082  client :8084
```

- O navegador só chama `/api/...` no próprio endereço do painel.
- Em desenvolvimento, o `proxy.conf.js` repassa essas chamadas ao Gateway. No Docker, quem faz isso é o nginx.
- O Gateway exige `Authorization: Bearer <token>` em tudo, menos no login. O `authInterceptor` coloca o token em toda chamada aos três serviços.

## Pré-requisitos

- Node.js **24.x** (testado com 24.14.0) ou 22.12+ e npm 10+.
- O serviço **base** (Gateway) rodando na porta 8080, com os serviços user, product e client atrás dele. Veja o README do repositório `base`.
- Um usuário cadastrado no serviço user. Como o Gateway protege `POST /usuarios`, o primeiro usuário é criado direto no serviço user:

  ```powershell
  Invoke-RestMethod -Method Post -Uri http://localhost:8081/usuarios `
    -ContentType "application/json" -Body '{"username":"admin","password":"troque-esta-senha"}'
  ```

## Instalação e execução em desenvolvimento

```powershell
npm install
npm start          # ng serve em http://localhost:4200, com proxy para o Gateway
```

Para usar outro endereço de Gateway, não é preciso alterar nenhum arquivo:

```powershell
$env:GATEWAY_URL="http://localhost:9090"; npm start
```

Se o Gateway estiver desligado, o proxy responde 503 e o painel mostra "Serviço ... indisponível".

## Variáveis de ambiente

| Variável | Onde | Padrão | Descrição |
|---|---|---|---|
| `GATEWAY_URL` | `npm start` e contêiner | `http://localhost:8080` (dev) / `http://host.docker.internal:8080` (Docker) | Endereço do Gateway |
| `NGINX_RESOLVER` | contêiner | `127.0.0.11` | DNS usado pelo nginx para achar o Gateway (o padrão é o DNS interno do Docker) |
| `PANEL_PORT` | `docker compose` | `4200` | Porta do painel na máquina host |

As URLs base de cada serviço (`/api/user`, `/api/product`, `/api/client`) ficam em `src/environments/`.

## Testes e lint

```powershell
npm test -- --watch=false              # execução única (Vitest)
npm test -- --watch=false --coverage   # com relatório de cobertura (mínimo de 80%)
npm run lint                           # ESLint + angular-eslint
```

Os testes incluem:

- **Testes de propriedade (fast-check, 100+ execuções cada):**
  - ida e volta da máscara de CNPJ;
  - dígitos verificadores do CNPJ;
  - ida e volta do formatador de reais (BRL);
  - o normalizador de erros sempre gera uma mensagem;
  - nenhum modelo de usuário entregue às telas contém senha.
- **Testes da Camada API:** método, URL, parâmetros, cabeçalhos e corpo de cada chamada, com `HttpTestingController`.
- **Testes de componente:**
  - login;
  - listagem e formulário de clientes;
  - estabelecimentos do cliente (lista, formulário e histórico de planos);
  - formulário de produto e o aviso ao inativar um produto em uso;
  - Dashboard;
  - inativação de categoria com resposta 409.

  Cada teste de componente também roda o **axe-core**, que verifica as regras WCAG A/AA.

## Build e Docker

```powershell
npm run build                 # gera dist/superadmin-frontend/browser
docker compose up --build     # painel em http://localhost:4200
```

A imagem usa dois estágios: Node faz o build e o nginx serve os arquivos. O endereço do Gateway é lido de `GATEWAY_URL` quando o contêiner inicia, sem precisar de novo build:

```powershell
docker run -p 4200:80 -e GATEWAY_URL=http://meu-gateway:8080 easyeats-superadmin
```

Sobre o nginx (`nginx/default.conf.template`):

- `/api/**` vai para o Gateway e o cabeçalho `Authorization` é preservado.
- Qualquer outra rota devolve o `index.html`, e o Angular decide a tela.
- Arquivos com hash no nome ficam em cache por 1 ano. O `index.html` não vai para o cache.
- Se o Gateway cair, o nginx responde 502 e continua servindo o painel.

> No Docker do Linux, o `host.docker.internal` só existe no `/etc/hosts`, e o resolver do nginx não lê esse arquivo. Nesse caso, defina `GATEWAY_URL` com o IP da máquina (ex.: `http://172.17.0.1:8080`) ou coloque o painel na mesma rede Docker do Gateway (ex.: `http://gateway:8080`).

## Estrutura do código

```
src/app/
  api/            Camada API: um serviço por microsserviço (user, product, client) e os modelos
  core/
    auth/         Sessão (localStorage), login/logout/expiração, guards de rota
    config/       URLs base dos serviços (AppConfig)
    errors/       Normalizador de erros: ProblemDetail, erro do Spring, texto -> um formato só
    http/         Interceptors: token Bearer e conversão de erros (401 -> sessão expirada)
    i18n/         pt-BR: locale, moeda, textos do paginador
    notifications Snackbars de sucesso (4 s) e de erro (até fechar)
    theme/        Tema claro/escuro (preferência salva ou a do sistema)
    title/        Título da aba + foco no <h1> a cada navegação
  layout/         Shell (menu lateral, barra superior) e página 404
  shared/
    forms/        Máscara de CNPJ, guard de alterações não salvas, utilitários de formulário
    pipes/        cnpjMask, brl, statusLabel
    ui/           Cabeçalho de página, Estado_Vazio, Skeleton, etiqueta de status, diálogo de confirmação
    util/         CNPJ, moeda, query params, listas no navegador, breakpoints
    validators/   CNPJ, telefone, preço, confirmação de senha
  features/       Telas: auth (login), dashboard, clients, categories, products, users
src/styles/       Tema Material 3 e tokens do design system
src/testing/      Funções de apoio dos testes (providers, axe-core)
```

## Dependências de outros times

Itens que o painel não resolve sozinho (detalhes na tabela "Fora de escopo" da spec):

| Item | Repositório | Situação |
|---|---|---|
| Porta padrão do serviço product é 8080, igual à do Gateway | `api-product` | Rodar com `SERVER_PORT=8082` até ajustar |
| `GET /usuarios/listar-por-nome/{username}` devolve `password` | `joao-vitor1007/user` | O painel descarta o campo; pedir remoção |
| Login recebe a senha na URL (query string) | `joao-vitor1007/user` | Pedir aceite de corpo JSON |
| Sem edição, papéis (roles) nem perfil super admin de usuários | `joao-vitor1007/user` | Qualquer usuário cadastrado acessa o painel |
| Product e client não validam o JWT por conta própria | `api-product`, `EasyEats-Project/client` | Protegidos pelo Gateway; não expor as portas 8082/8084 |
| Erros do product sem mensagem no corpo | `api-product` | O painel usa mensagens próprias por status |
| Reativação de cliente e de estabelecimento | `EasyEats-Project/client` | Só existe inativar (`DELETE`) |
| Produto do estabelecimento é só uma referência (`produtoId`) | `EasyEats-Project/client` | O client não consulta o serviço de produtos; o painel só oferece produtos ativos |
| Histórico de planos guarda só produto e período | `EasyEats-Project/client` | Nome e preço mostrados são os atuais do produto |
| Paginação no servidor para produtos, categorias e usuários | `api-product`, `joao-vitor1007/user` | Busca e paginação feitas no navegador |
| Vendas, assinaturas e métricas | a definir | O Dashboard usa só números das listagens |
