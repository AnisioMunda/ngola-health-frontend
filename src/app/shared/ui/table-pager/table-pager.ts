import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Page, PageTotalPipe } from '../../../core/http/page';

/**
 * Rodapé de uma lista paginada: total, página actual, anterior/seguinte e quantos por página.
 * Fica sempre visível quando há resultados (mesmo com uma só página), para o utilizador saber
 * onde está e poder mudar o tamanho da página.
 *
 * <app-table-pager [page]="page" itemLabel="paciente(s)" [loading]="loading()"
 *   (pageChange)="goToPage($event)" (pageSizeChange)="setPageSize($event)" />
 */
@Component({
  selector: 'app-table-pager',
  imports: [PageTotalPipe],
  template: `
    <footer class="pager">
      <p class="pager__total" aria-live="polite">
        <strong>{{ page() | pageTotal }}</strong> {{ itemLabel() }}
      </p>

      <div class="pager__controls">
        <label class="pager__size">
          <span>Por página</span>
          <select [value]="page().size" (change)="onSize($event)" [disabled]="loading()">
            @for (size of pageSizes(); track size) {
              <option [value]="size" [selected]="size === page().size">{{ size }}</option>
            }
          </select>
        </label>

        <nav class="pager__nav" aria-label="Paginação">
          <button
            class="btn btn-small btn-secondary"
            type="button"
            [disabled]="page().page === 0 || loading()"
            (click)="pageChange.emit(page().page - 1)"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5" /></svg>
            Anterior
          </button>
          <span class="pager__info">
            Página <strong>{{ page().page + 1 }}</strong> de
            <strong>{{ totalPages() }}{{ page().totalCapped ? '+' : '' }}</strong>
          </span>
          <button
            class="btn btn-small btn-secondary"
            type="button"
            [disabled]="page().page + 1 >= totalPages() || loading()"
            (click)="pageChange.emit(page().page + 1)"
          >
            Seguinte
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5" /></svg>
          </button>
        </nav>
      </div>
    </footer>
  `,
  styles: `
    :host {
      display: block;
    }

    .pager {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem 1.25rem;
      padding: 0.75rem 1.1rem;
      background: #fbfcfc;
      border-top: 1px solid var(--table-border);
      color: var(--card-muted);
      font-size: 0.78rem;
    }

    .pager__total {
      margin: 0;

      strong {
        color: var(--card-text);
        font-variant-numeric: tabular-nums;
      }
    }

    .pager__controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem 1.25rem;
    }

    .pager__size {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;

      select {
        min-height: 2rem;
        padding: 0.2rem 1.6rem 0.2rem 0.6rem;
        color: var(--card-text);
        background: #fff;
        border: 1px solid var(--field-border);
        border-radius: 0.55rem;
        font: inherit;
        font-size: 0.78rem;

        &:focus-visible {
          outline: 2px solid var(--card-accent);
          outline-offset: 1px;
        }
      }
    }

    .pager__nav {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
    }

    .pager__info {
      white-space: nowrap;

      strong {
        color: var(--card-text);
        font-variant-numeric: tabular-nums;
      }
    }

    @media (max-width: 600px) {
      .pager,
      .pager__controls {
        flex-direction: column;
        align-items: stretch;
      }

      .pager__nav {
        justify-content: space-between;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablePager {
  readonly page = input.required<Page<unknown>>();
  /** Nome dos itens no total, ex.: "paciente(s)". */
  readonly itemLabel = input('resultado(s)');
  readonly loading = input(false);
  readonly pageSizes = input<number[]>([10, 20, 50]);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected totalPages(): number {
    return Math.max(1, this.page().totalPages);
  }

  protected onSize(event: Event): void {
    this.pageSizeChange.emit(Number((event.target as HTMLSelectElement).value));
  }
}
