import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { NotificationType, TYPE_META } from './data/notification.model';

/** Ícone do tipo de notificação num quadrado com a cor do tipo (sino e página). */
@Component({
  selector: 'app-notification-icon',
  host: { '[attr.data-tone]': 'meta().tone', 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 24 24"><path [attr.d]="meta().icon" /></svg>`,
  styles: `
    :host {
      --tone: #0e8979;
      --tone-soft: #e7f5f1;

      display: grid;
      width: 2.3rem;
      height: 2.3rem;
      flex: 0 0 auto;
      place-items: center;
      color: var(--tone);
      background: var(--tone-soft);
      border-radius: 0.7rem;
    }
    :host([data-tone='rose']) {
      --tone: #c2475a;
      --tone-soft: #fdecef;
    }
    :host([data-tone='amber']) {
      --tone: #bd7b14;
      --tone-soft: #fff4df;
    }
    :host([data-tone='blue']) {
      --tone: #3574bd;
      --tone-soft: #eaf2fc;
    }
    :host([data-tone='slate']) {
      --tone: #5a6b72;
      --tone-soft: #eef2f3;
    }
    svg {
      width: 1.15rem;
      height: 1.15rem;
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.7;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationIcon {
  readonly type = input.required<NotificationType>();
  protected readonly meta = computed(() => TYPE_META[this.type()] ?? TYPE_META.SYSTEM);
}
