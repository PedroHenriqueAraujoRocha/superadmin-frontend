// @ts-check
/**
 * Proxy do servidor de desenvolvimento (`ng serve`).
 *
 * O navegador só conversa com http://localhost:4200 (mesma origem, sem CORS).
 * Tudo que começa com /api é repassado ao Gateway (serviço base), que valida o
 * token e encaminha para o microsserviço certo:
 *
 *   /api/user/**    -> serviço user
 *   /api/product/** -> serviço product
 *   /api/client/**  -> serviço client
 *
 * O caminho é repassado sem alteração; quem remove o prefixo /api/{serviço} é o Gateway.
 *
 * Endereço do Gateway: variável de ambiente GATEWAY_URL (padrão http://localhost:8080).
 *   PowerShell: $env:GATEWAY_URL="http://localhost:9090"; npm start
 */
const target = process.env['GATEWAY_URL'] || 'http://localhost:8080';

module.exports = {
  '/api': {
    target,
    secure: false,
    changeOrigin: true,
    logLevel: 'warn',
    /**
     * Se o Gateway estiver desligado, responde 503 em vez de derrubar a conexão.
     * Assim o painel mostra "Serviço ... indisponível" (Requisito 13.6).
     * @param {any} proxy
     */
    configure: (proxy) => {
      proxy.on('error', (/** @type {Error} */ err, /** @type {any} */ _req, /** @type {any} */ res) => {
        console.warn(`[proxy] Gateway indisponível em ${target}: ${err.message}`);
        if (res && typeof res.writeHead === 'function' && !res.headersSent) {
          res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Gateway indisponível');
        }
      });
    },
  },
};
