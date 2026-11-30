import { Pipe, PipeTransform } from '@angular/core';

import { Status } from '../../api/models';

const LABELS: Record<Status, string> = { ATIVO: 'Ativo', INATIVO: 'Inativo' };

/** ATIVO -> "Ativo", INATIVO -> "Inativo" (Requisito 17.3). */
@Pipe({ name: 'statusLabel' })
export class StatusLabelPipe implements PipeTransform {
  transform(value: Status | null | undefined): string {
    return value ? (LABELS[value] ?? value) : '';
  }
}
