import { FormControl, FormGroup } from '@angular/forms';

import { errorMessage } from '../forms/form-utils';
import { matchesText, paginate } from '../util/local-list';
import { toHttpParams, toRouteQueryParams, readInt } from '../util/query-params';
import { cnpjValidator, moneyValidator, notBlankValidator, passwordMatchValidator, phoneValidator } from './validators';

describe('validadores', () => {
  it('cnpjValidator', () => {
    expect(cnpjValidator(new FormControl(''))).toBeNull();
    expect(cnpjValidator(new FormControl('11.222.333/0001-81'))).toBeNull();
    expect(cnpjValidator(new FormControl('11.222.333/0001-80'))).toEqual({ cnpj: 'CNPJ inválido' });
  });

  it('phoneValidator', () => {
    expect(phoneValidator(new FormControl('+55 (48) 3622-0000'))).toBeNull();
    expect(phoneValidator(new FormControl('48 9999a'))).toEqual({ phone: 'Use apenas dígitos, espaços e + ( ) -' });
  });

  it('moneyValidator e notBlankValidator', () => {
    expect(moneyValidator(new FormControl('99,90'))).toBeNull();
    expect(moneyValidator(new FormControl(''))).toBeNull();
    expect(moneyValidator(new FormControl('9,999'))).not.toBeNull();
    expect(notBlankValidator(new FormControl('   '))).toEqual({ required: true });
    expect(notBlankValidator(new FormControl('a'))).toBeNull();
  });

  it('passwordMatchValidator marca a confirmação', () => {
    const form = new FormGroup(
      { password: new FormControl('abc'), confirm: new FormControl('abd') },
      { validators: passwordMatchValidator('password', 'confirm') },
    );
    expect(form.controls.confirm.errors?.['mismatch']).toBe('As senhas não conferem');
    form.controls.confirm.setValue('abc');
    expect(form.controls.confirm.errors).toBeNull();
  });

  it('errorMessage escolhe a mensagem certa', () => {
    expect(errorMessage(null)).toBe('');
    expect(errorMessage({ server: 'Do servidor', required: true })).toBe('Do servidor');
    expect(errorMessage({ required: true }, { required: 'Informe' })).toBe('Informe');
    expect(errorMessage({ maxlength: { requiredLength: 150 } })).toBe('Use no máximo 150 caracteres');
    expect(errorMessage({ email: true })).toBe('E-mail inválido');
    expect(errorMessage({ cnpj: 'CNPJ inválido' })).toBe('CNPJ inválido');
  });
});

describe('utilitários de lista e query', () => {
  it('matchesText ignora acentos e maiúsculas', () => {
    expect(matchesText('Pizzária Bella', 'pizzaria')).toBe(true);
    expect(matchesText('Sushi', 'pizza')).toBe(false);
    expect(matchesText('x', '')).toBe(true);
  });

  it('paginate recorta e corrige página fora do limite', () => {
    const items = Array.from({ length: 25 }, (_, i) => i);
    expect(paginate(items, 1, 10)).toEqual({ items: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], pageIndex: 1 });
    expect(paginate(items, 9, 10).pageIndex).toBe(2);
    expect(paginate([], 3, 10)).toEqual({ items: [], pageIndex: 0 });
  });

  it('toHttpParams omite vazios; toRouteQueryParams troca vazios por null', () => {
    expect(toHttpParams({ a: 0, b: '', c: null, d: undefined, e: ' x ' }).toString()).toBe('a=0&e=x');
    expect(toRouteQueryParams({ a: '', b: 1, c: null })).toEqual({ a: null, b: '1', c: null });
  });

  it('readInt valida números e valores permitidos', () => {
    expect(readInt('3', 0)).toBe(3);
    expect(readInt('-1', 0)).toBe(0);
    expect(readInt('abc', 7)).toBe(7);
    expect(readInt('30', 20, [10, 20, 50])).toBe(20);
  });
});
