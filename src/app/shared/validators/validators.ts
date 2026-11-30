import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { isValidCnpj } from '../util/cnpj';
import { parseBrl } from '../util/money';

/** Validador_CNPJ: formato e dígitos verificadores (Requisito 7.4). Valor vazio fica para o `required`. */
export const cnpjValidator: ValidatorFn = (control: AbstractControl<string | null>): ValidationErrors | null => {
  const value = control.value ?? '';
  if (value === '') return null;
  return isValidCnpj(value) ? null : { cnpj: 'CNPJ inválido' };
};

const PHONE_PATTERN = /^[0-9+()\-\s]*$/;

/** Telefone: só dígitos, espaços e + ( ) - (Requisito 7.5), igual ao serviço client. */
export const phoneValidator: ValidatorFn = (control: AbstractControl<string | null>): ValidationErrors | null => {
  const value = control.value ?? '';
  return PHONE_PATTERN.test(value) ? null : { phone: 'Use apenas dígitos, espaços e + ( ) -' };
};

/** Preço em texto: número válido, maior ou igual a zero, até duas casas (Requisito 11.1). */
export const moneyValidator: ValidatorFn = (control: AbstractControl<string | null>): ValidationErrors | null => {
  const value = (control.value ?? '').trim();
  if (value === '') return null;
  return parseBrl(value) === null ? { money: 'Informe um valor válido, por exemplo 99,90' } : null;
};

/** Campo com só espaços conta como vazio. */
export const notBlankValidator: ValidatorFn = (control: AbstractControl<string | null>): ValidationErrors | null => {
  const value = control.value;
  return typeof value === 'string' && value.length > 0 && value.trim() === '' ? { required: true } : null;
};

/**
 * Confirmação de senha (Requisito 12.6). Aplicado no FormGroup; o erro é colocado
 * no próprio campo de confirmação para a mensagem aparecer junto dele.
 */
export function passwordMatchValidator(passwordKey: string, confirmKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey);
    const confirm = group.get(confirmKey);
    if (!password || !confirm) return null;

    const mismatch = !!confirm.value && password.value !== confirm.value;
    const errors = { ...(confirm.errors ?? {}) };
    if (mismatch) errors['mismatch'] = 'As senhas não conferem';
    else delete errors['mismatch'];
    confirm.setErrors(Object.keys(errors).length ? errors : null);
    return mismatch ? { mismatch: true } : null;
  };
}
