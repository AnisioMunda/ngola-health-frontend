import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { initialsOf } from '../search-picker/search-picker';

/** O item escolhido numa pesquisa (doente, médico…), com o botão para trocar. */
@Component({
  selector: 'app-picked-card',
  template: `
    <div class="chosen">
      <span class="avatar avatar--{{ tone() }}" aria-hidden="true">{{ initials(title()) }}</span>
      <span class="chosen__text">
        <strong>{{ title() }}</strong>
        @if (subtitle()) {
          <small>{{ subtitle() }}</small>
        }
      </span>
      <button class="btn btn-small btn-secondary" type="button" (click)="change.emit()">
        Trocar
      </button>
    </div>
  `,
  styles: `
    .chosen {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.7rem 0.8rem;
      background: #f4faf8;
      border: 1px solid #cfe7df;
      border-radius: 0.75rem;
    }
    .chosen__text {
      display: flex;
      min-width: 0;
      flex: 1;
      flex-direction: column;
    }
    .chosen__text strong {
      color: var(--card-text);
      font-size: 0.92rem;
    }
    .chosen__text small {
      color: var(--card-muted);
      font-size: 0.76rem;
    }
    .avatar {
      display: grid;
      width: 2.4rem;
      height: 2.4rem;
      flex: 0 0 auto;
      place-items: center;
      border-radius: 50%;
      font-size: 0.76rem;
      font-weight: 750;
    }
    .avatar--blue {
      color: #2f6aa8;
      background: #e8f1fb;
    }
    .avatar--rose {
      color: #a3456b;
      background: #fbeaf1;
    }
    .avatar--teal {
      color: #0e6f62;
      background: #e7f5f1;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickedCard {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly tone = input<'blue' | 'rose' | 'teal'>('blue');
  readonly change = output<void>();

  protected readonly initials = initialsOf;
}
