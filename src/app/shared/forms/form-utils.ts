import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';

/**
 * Ao tentar salvar com campos inválidos (Requisito 14.1): marca tudo como "tocado"
 * (as mensagens aparecem) e move o foco para o primeiro campo inválido.
 *
 * @returns true se o formulário está válido.
 */
export function validateAndFocus(form: FormGroup, host: HTMLElement): boolean {
  form.markAllAsTouched();
  form.updateValueAndValidity();
  if (form.valid) return true;

  // Espera o Angular aplicar as classes de erro antes de procurar o campo.
  setTimeout(() => {
    const invalid = host.querySelector<HTMLElement>(
      'input.ng-invalid, textarea.ng-invalid, mat-select.ng-invalid, [formcontrolname].ng-invalid',
    );
    invalid?.focus();
  });
  return false;
}

/**
 * Coloca nos campos as mensagens de erro vindas do servidor (Requisitos 7.12 e 13.10).
 * @returns os nomes dos campos que receberam mensagem.
 */
export function applyServerErrors(form: FormGroup, fieldErrors: Record<string, string> | undefined): string[] {
  if (!fieldErrors) return [];
  const applied: string[] = [];
  for (const [field, message] of Object.entries(fieldErrors)) {
    const control = form.get(field);
    if (!control) continue;
    setServerError(control, message);
    applied.push(field);
  }
  return applied;
}

/** Marca um campo com um erro vindo do servidor; o erro some quando o usuário edita o campo. */
export function setServerError(control: AbstractControl, message: string): void {
  control.setErrors({ ...(control.errors ?? {}), server: message });
  control.markAsTouched();
}

/**
 * Escolhe a mensagem a exibir no <mat-error> de um campo.
 * Validadores próprios guardam a mensagem no próprio erro (ex.: { cnpj: 'CNPJ inválido' }).
 */
export function errorMessage(errors: ValidationErrors | null | undefined, labels: Record<string, string> = {}): string {
  if (!errors) return '';
  if (errors['server']) return String(errors['server']);
  if (errors['required']) return labels['required'] ?? 'Campo obrigatório';
  if (errors['maxlength']) return `Use no máximo ${errors['maxlength'].requiredLength} caracteres`;
  if (errors['email']) return 'E-mail inválido';
  if (errors['min']) return labels['min'] ?? `O valor mínimo é ${errors['min'].min}`;
  for (const value of Object.values(errors)) {
    if (typeof value === 'string') return value;
  }
  return labels['default'] ?? 'Valor inválido';
}
