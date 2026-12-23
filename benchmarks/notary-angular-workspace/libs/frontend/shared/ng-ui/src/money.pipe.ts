import { Pipe, type PipeTransform } from '@angular/core';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(amount: number | null | undefined): string {
    if (amount == null) {
      return '—';
    }
    const [integer, decimals] = Math.abs(amount).toFixed(2).split('.');
    const grouped = integer.replace(/\B(?=(\d{3})+$)/g, ' ');
    return `${amount < 0 ? '-' : ''}${grouped}${decimals === '00' ? '' : `,${decimals}`} €`;
  }
}
