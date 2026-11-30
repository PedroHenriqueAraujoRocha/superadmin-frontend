import { AppConfig } from '../app/core/config/app-config';

/**
 * Configuração de produção. As URLs são relativas: o navegador chama a própria
 * origem do painel e o nginx encaminha /api/** ao Gateway (Requisito 18.2).
 */
export const environment: AppConfig = {
  userBaseUrl: '/api/user',
  productBaseUrl: '/api/product',
  clientBaseUrl: '/api/client',
};
