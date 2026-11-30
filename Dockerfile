# =============================================================================
# Imagem do Painel (Requisito 19.1), em dois estágios:
#   1) "build": Node instala as dependências e gera o build de produção do Angular;
#   2) "runtime": nginx serve os arquivos gerados e encaminha /api ao Gateway.
# =============================================================================

# ---- Estágio 1: build ----
FROM node:24-alpine AS build
WORKDIR /app
# Copia primeiro só os manifestos para o Docker reaproveitar o cache do npm ci.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# ---- Estágio 2: runtime ----
FROM nginx:1.29-alpine
# Valores padrão; troque com -e GATEWAY_URL=... ao rodar o contêiner (sem novo build).
ENV GATEWAY_URL=http://host.docker.internal:8080 \
    NGINX_RESOLVER=127.0.0.11
# A imagem oficial processa /etc/nginx/templates/*.template ao iniciar (envsubst).
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/superadmin-frontend/browser /usr/share/nginx/html
EXPOSE 80
