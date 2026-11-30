import { BreakpointObserver } from '@angular/cdk/layout';
import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

/** Viewport_Móvel: largura inferior a 960 px. */
export const MOBILE_QUERY = '(max-width: 959.98px)';

/** Signal verdadeiro enquanto a janela estiver em Viewport_Móvel. Chamar dentro de um contexto de injeção. */
export function injectIsMobile(): Signal<boolean> {
  const observer = inject(BreakpointObserver);
  return toSignal(observer.observe(MOBILE_QUERY).pipe(map((state) => state.matches)), {
    initialValue: observer.isMatched(MOBILE_QUERY),
  });
}
