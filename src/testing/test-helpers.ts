import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Routes, provideRouter, withComponentInputBinding } from '@angular/router';
import axe from 'axe-core';

import { authInterceptor } from '../app/core/http/auth.interceptor';
import { errorInterceptor } from '../app/core/http/error.interceptor';
import { providePtBr } from '../app/core/i18n/provide-pt-br';

/** Providers comuns dos testes de componente: roteador, HttpClient de teste e interceptors reais. */
export function componentTestProviders(routes: Routes = []): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    provideHttpClientTesting(),
    providePtBr(),
    // Sem animações: o jsdom não dispara eventos de fim de animação, que os diálogos esperam ao fechar.
    { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
  ];
}

/**
 * Roda o axe-core (regras WCAG 2.0/2.1 nível A e AA) no componente e falha se houver violações
 * (Requisito 16.8). O contraste de cores não é verificado aqui porque o jsdom não calcula estilos;
 * ele é garantido pelas cores do tema Material 3.
 */
export async function expectNoA11yViolations(fixture: ComponentFixture<unknown>): Promise<void> {
  const results = await axe.run(fixture.nativeElement as HTMLElement, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`);
  expect(summary).toEqual([]);
}

/** Digita em um input e dispara os eventos que o Angular escuta. */
export function typeInto(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value;
  input.dispatchEvent(new Event('input'));
  input.dispatchEvent(new Event('blur'));
}

/** Busca elemento por texto exato (botões, links). */
export function byText<T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string, text: string): T {
  const element = Array.from(root.querySelectorAll<T>(selector)).find((el) => el.textContent?.trim() === text);
  if (!element) throw new Error(`Elemento "${selector}" com texto "${text}" não encontrado`);
  return element;
}

/** Espera o Angular estabilizar (zoneless) após eventos e respostas HTTP. */
export async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}
