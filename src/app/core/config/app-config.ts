import { InjectionToken } from '@angular/core';

import { environment } from '../../../environments/environment';

/** URL base de cada microsserviço, vista pelo navegador (Requisito 18.1). */
export interface AppConfig {
  userBaseUrl: string;
  productBaseUrl: string;
  clientBaseUrl: string;
}

export type ServiceName = 'user' | 'product' | 'client';

/** Nome do serviço usado nas mensagens "Serviço {nome} indisponível". */
export const SERVICE_LABELS: Record<ServiceName, string> = {
  user: 'de usuários',
  product: 'de produtos',
  client: 'de clientes',
};

/** Token de injeção da configuração. Em testes, pode ser sobrescrito com `{ provide: APP_CONFIG, useValue: ... }`. */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  providedIn: 'root',
  factory: () => environment,
});

/** Descobre a qual serviço uma URL pertence, pelo prefixo. */
export function serviceForUrl(config: AppConfig, url: string): ServiceName | undefined {
  if (url.startsWith(config.userBaseUrl)) return 'user';
  if (url.startsWith(config.productBaseUrl)) return 'product';
  if (url.startsWith(config.clientBaseUrl)) return 'client';
  return undefined;
}
