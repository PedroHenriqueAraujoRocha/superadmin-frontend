import { Directive, ElementRef, HostListener, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

import { maskCnpj } from '../util/cnpj';

/**
 * Aplica a máscara XX.XXX.XXX/XXXX-XX enquanto o usuário digita (Requisito 7.3).
 * Letras viram maiúsculas e caracteres não aceitos em cada posição são descartados.
 */
@Directive({ selector: 'input[appCnpjMask]' })
export class CnpjMaskDirective {
  private readonly control = inject(NgControl, { self: true });
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  @HostListener('input')
  onInput(): void {
    const masked = maskCnpj(this.input.value);
    if (masked !== this.input.value) {
      this.input.value = masked;
      this.control.control?.setValue(masked);
    }
  }
}
