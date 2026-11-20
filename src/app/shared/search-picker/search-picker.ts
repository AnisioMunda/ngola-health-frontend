import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

/** Um resultado da pesquisa: o que se mostra e a cor do avatar. */
export interface PickerItem {
  id: string;
  title: string;
  subtitle: string;
  /** Cor do avatar: azul (por omissão), rosa ou verde. */
  tone?: 'blue' | 'rose' | 'teal';
}

/** "Ana Maria Silva" → "AS". */
export function initialsOf(name: string): string {
  const parts = name
    .trim()
    .replace(/^(Dr\.?|Dra\.?|Enf\.?)\s+/i, '')
    .split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  ).toUpperCase();
}

/**
 * Pesquisa com lista de resultados para escolher um (doente, médico…). Só apresenta: quem o usa
 * decide como pesquisar (servidor ou lista local) a partir do termo ([(term)] / (termChange)).
 *
 * <app-search-picker label="Pesquisar médico" [items]="results" [(term)]="term"
 *   (picked)="choose($event)" />
 */
@Component({
  selector: 'app-search-picker',
  imports: [FormsModule],
  template: `
    <label class="field">
      <span>{{ label() }}</span>
      <span class="search-box">
        <svg class="search-icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" />
          <path d="m13 13 3.5 3.5" />
        </svg>
        <input
          type="search"
          [name]="name()"
          autocomplete="off"
          [ngModel]="term()"
          (ngModelChange)="term.set($event)"
          (keydown.enter)="$event.preventDefault(); enter.emit()"
          [placeholder]="placeholder()"
        />
        @if (searching()) {
          <span class="spinner" aria-hidden="true"></span>
        }
      </span>
    </label>
    @if (error(); as message) {
      <small class="field-error">{{ message }}</small>
    }
    @if (items(); as list) {
      @if (list.length === 0) {
        <p class="none">{{ emptyText() }}</p>
      } @else {
        <ul class="candidates" aria-label="Resultados">
          @for (item of list; track item.id) {
            <li>
              <button class="candidate" type="button" (click)="picked.emit(item.id)">
                <span class="avatar avatar--{{ item.tone ?? 'blue' }}" aria-hidden="true">{{
                  initials(item.title)
                }}</span>
                <span class="candidate__text">
                  <strong>{{ item.title }}</strong>
                  <small>{{ item.subtitle }}</small>
                </span>
                <span class="candidate__pick">Escolher</span>
              </button>
            </li>
          }
        </ul>
      }
    }
  `,
  styleUrl: './search-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPicker {
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly name = input('search');
  /** Resultados; null = ainda não há pesquisa (não mostra lista). */
  readonly items = input<PickerItem[] | null>(null);
  readonly searching = input(false);
  readonly error = input<string | null>(null);
  readonly emptyText = input('Nenhum resultado.');
  readonly term = model('');

  readonly enter = output<void>();
  readonly picked = output<string>();

  protected readonly initials = initialsOf;
}
