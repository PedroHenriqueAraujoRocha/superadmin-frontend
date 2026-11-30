import { AppConfig } from '../app/core/config/app-config';

/**
 * Configuração de desenvolvimento (`ng serve`). O proxy.conf.js encaminha /api/** ao Gateway.
 */
export const environment: AppConfig = {
  userBaseUrl: '/api/user',
  productBaseUrl: '/api/product',
  clientBaseUrl: '/api/client',
};
