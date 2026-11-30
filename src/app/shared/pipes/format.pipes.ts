import { Pipe, PipeTransform } from '@angular/core';

import { maskCnpj } from '../util/cnpj';
import { formatBrl } from '../util/money';

/** 11222333000181 -> "11.222.333/0001-81" */
@Pipe({ name: 'cnpjMask' })
export class CnpjMaskPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return maskCnpj(value);
  }
}

/** 1234.5 -> "R$ 1.234,50" */
@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  transform(value: number | null | undefined): string {
    return formatBrl(value);
  }
}
