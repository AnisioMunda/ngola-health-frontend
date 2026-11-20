import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { Page, PageTotalPipe } from '../../../core/http/page';
import { TablePager } from '../../../shared/ui/table-pager/table-pager';
import { GENDER_LABELS, PatientSummary } from '../data/patient.model';
import { PatientService } from '../data/patient.service';

type StatusFilter = 'active' | 'inactive' | 'all';

/** Espera depois da última tecla antes de pesquisar (não pesquisa a cada letra). */
export const SEARCH_DEBOUNCE_MS = 300;

@Component({
  selector: 'app-patient-list',
  imports: [FormsModule, RouterLink, PageTotalPipe, TablePager],
  templateUrl: './patient-list.html',
  styleUrl: './patient-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientList implements OnInit {
  private readonly patients = inject(PatientService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private request?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;
  /** Termo da última pesquisa feita (o que a lista está a mostrar). */
  protected readonly lastSearch = signal('');

  protected readonly genderLabels = GENDER_LABELS;
  protected readonly canWrite = computed(() => this.auth.hasAnyRole(ACCESS.patientsWrite));
  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(ACCESS.patientsAdmin));
  protected readonly result = signal<Page<PatientSummary> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected searchTerm = '';
  protected status: StatusFilter = 'active';
  private page = 0;
  private pageSize = 20;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.searchTimer));
  }

  ngOnInit(): void {
    this.load();
  }

  /** Pesquisa enquanto se escreve, depois de uma pausa curta. */
  protected onSearchChange(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      if (this.searchTerm.trim() !== this.lastSearch()) this.searchNow();
    }, SEARCH_DEBOUNCE_MS);
  }

  /** Pesquisa já (Enter ou mudança de estado). */
  protected searchNow(): void {
    clearTimeout(this.searchTimer);
    this.page = 0;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected setPageSize(size: number): void {
    this.pageSize = size;
    this.page = 0;
    this.load();
  }

  /** Clique em qualquer ponto da linha abre a ficha (excepto nos botões e ligações). */
  protected open(id: string, event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(['/patients', id]);
  }

  protected totalLabel(): string {
    return this.status === 'inactive'
      ? 'inactivos'
      : this.status === 'all'
        ? 'no total'
        : 'registados';
  }

  /** "Ana Maria Silva" → "AS". */
  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    const first = parts[0]?.[0] ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase();
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.lastSearch.set(this.searchTerm.trim());
    this.request = this.patients
      .search({
        search: this.lastSearch(),
        active: this.status === 'all' ? undefined : this.status === 'active',
        page: this.page,
        size: this.pageSize,
      })
      .subscribe({
        next: (page) => {
          this.result.set(page);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err).message);
          this.loading.set(false);
        },
      });
  }
}
