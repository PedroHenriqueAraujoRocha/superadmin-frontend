import { defineConfig } from 'vitest/config';

/**
 * Configuração extra do Vitest, lida pelo `ng test` (opção runnerConfig do angular.json).
 *
 * O padrão de 5 s por teste é curto para os testes de componente que rodam o axe-core
 * (verificação de acessibilidade) numa página inteira: quando vários arquivos rodam em
 * paralelo e o computador está ocupado, eles estouravam o tempo sem haver erro de verdade.
 */
export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
