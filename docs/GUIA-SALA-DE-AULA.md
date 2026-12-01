# Guia: rodar o Easy Eats completo e entrar no painel

> **Caminho mais rápido: Docker.** Se o computador tiver o Docker Desktop, o repositório `easyeats-stack` sobe banco, serviços, gateway, painel e o usuário `admin` com um comando só (`docker compose up --build`). O passo a passo manual abaixo serve para quem não pode usar Docker.

Passo a passo para subir os 4 serviços e o painel numa máquina Windows (PowerShell) e fazer o primeiro login.

## 1. O que precisa estar instalado

- JDK 25 (os serviços usam Java 25). Com JDK 24, acrescente `-Djava.version=24` nos comandos `mvnw`.
- Node.js 22.12+ ou 24.x e npm.
- PostgreSQL rodando em `localhost:5432` com o usuário `postgres` e a senha `root`. Se a senha for outra, troque nos comandos abaixo.

## 2. Repositórios

Clone todos na mesma pasta:

```powershell
git clone https://github.com/joao-vitor1007/user.git
git clone https://github.com/PedroHenriqueAraujoRocha/api-product.git
git clone https://github.com/EasyEats-Project/client.git
git clone https://github.com/joao-vitor1007/base.git
git clone https://github.com/PedroHenriqueAraujoRocha/superadmin-frontend.git
```

## 3. Bancos de dados (uma vez só)

Cada serviço usa o seu banco. As tabelas são criadas sozinhas na primeira execução.

```powershell
$env:PGPASSWORD = 'root'
$psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
& $psql -h localhost -U postgres -c 'CREATE DATABASE product_db'
& $psql -h localhost -U postgres -c 'CREATE DATABASE client_db'
& $psql -h localhost -U postgres -c 'CREATE DATABASE "user-easy-eats"'
```

## 4. Subir os serviços

Abra **um terminal por serviço**, nesta ordem. Portas: gateway 8080, user 8081, product 8082, client 8084.

**user** (8081), em `user\user`:

```powershell
$env:SEED_ADMIN_ENABLED = 'true'   # cria o usuário admin (veja a seção 5)
.\mvnw.cmd spring-boot:run
```

**product** (8082), em `api-product\product-main`:

```powershell
.\mvnw.cmd spring-boot:run
```

**client** (8084), em `client`:

```powershell
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://localhost:5432/client_db'
$env:SPRING_DATASOURCE_USERNAME = 'postgres'
$env:SPRING_DATASOURCE_PASSWORD = 'root'
$env:SPRING_DOCKER_COMPOSE_ENABLED = 'false'
.\mvnw.cmd spring-boot:run
```

**base / gateway** (8080), em `base\base`:

```powershell
.\mvnw.cmd spring-boot:run
```

**painel** (4200), em `superadmin-frontend`:

```powershell
npm install   # só na primeira vez
npm start
```

Abra http://localhost:4200

> O `JWT_SECRET` do gateway e do user precisa ser o mesmo. Os dois já vêm com o mesmo valor padrão de desenvolvimento, então não precisa definir nada.

## 5. Criar o usuário para fazer login

O painel só deixa entrar com um usuário cadastrado no serviço user. Existem duas formas.

### Opção A: automática, com o seed (recomendada para aula)

Com `SEED_ADMIN_ENABLED=true` no serviço user (seção 4), ele cria o usuário na inicialização, se ainda não existir:

| Campo | Valor padrão | Variável para trocar |
|---|---|---|
| Usuário | `admin` | `SEED_ADMIN_USERNAME` |
| Senha | `admin123` | `SEED_ADMIN_PASSWORD` |

Exemplo com outra senha:

```powershell
$env:SEED_ADMIN_ENABLED = 'true'
$env:SEED_ADMIN_PASSWORD = 'minha-senha'
.\mvnw.cmd spring-boot:run
```

Pode reiniciar à vontade: se o usuário já existe, nada é alterado, nem a senha.

Sem `SEED_ADMIN_ENABLED=true` o seed não roda. Isso é proposital, para um ambiente real nunca ganhar uma conta com senha conhecida.

### Opção B: manual, chamando a API do user

Funciona em qualquer versão do serviço user. Chame o serviço **direto na porta 8081**, não pelo gateway, porque o gateway exige token e ainda não existe usuário para gerar o token:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8081/usuarios `
  -ContentType 'application/json' `
  -Body '{"username":"admin","password":"admin123"}'
```

A resposta é 201 sem corpo. Depois disso, os demais usuários podem ser criados pela tela **Usuários** do painel, já logado.

## 6. Entrar

1. Acesse http://localhost:4200
2. Usuário `admin`, senha `admin123` (ou a que você definiu).
3. Você cai no Dashboard.

Os dados de exemplo não vêm prontos. Cadastre pelo painel, nesta ordem, porque cada passo depende do anterior:

1. **Categorias:** crie uma categoria (ex.: Pizzaria).
2. **Produtos/Planos:** crie os planos BASIC, PLUS e PREMIUM dela.
3. **Clientes:** cadastre a empresa (ex.: CNPJ `11.222.333/0001-81`).
4. **Detalhe do cliente > Estabelecimentos:** cadastre as lojas da empresa e escolha o plano de cada uma. Um cliente pode ter várias lojas, cada uma com um plano diferente (ou o mesmo).
5. **Histórico de planos:** edite uma loja e troque o plano; o botão de histórico mostra os períodos de cada plano.

Inativar um cliente inativa também as lojas dele. Inativar um produto só avisa quantas lojas ativas ainda o usam.

## 7. Verificação rápida

```powershell
curl.exe http://localhost:8080/actuator/health                    # {"status":"UP"}: gateway no ar
curl.exe -i http://localhost:8080/api/product/categories          # 401: o gateway está exigindo token
curl.exe -X POST "http://localhost:8080/api/user/auth/login?username=admin&password=admin123"   # imprime o token
```

## 8. Problemas comuns

| Sintoma | Causa provável |
|---|---|
| "Usuário ou senha inválidos" | O usuário não foi criado (seed desligado ou passo da opção B não feito) ou a senha está errada. |
| "Serviço ... indisponível" no painel | O gateway (8080) ou o serviço citado não está rodando. Veja o terminal dele. |
| Painel responde 401 em tudo, mesmo logado | O `JWT_SECRET` do gateway e do user são diferentes. |
| `Port 8080 was already in use` ao subir o product | Versão antiga do product (porta padrão 8080). Rode `git pull` ou use `$env:SERVER_PORT = '8082'`. |
| Erro de conexão com o banco | O PostgreSQL não está rodando, ou o banco/senha não bate com a seção 3. |
| `ng serve` falha ao iniciar | Falta rodar `npm install`, ou a porta 4200 está ocupada. |
