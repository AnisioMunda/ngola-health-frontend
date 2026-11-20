import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';

import { toApiError } from '../../core/http/api-error';
import { GENDER_LABELS, PatientSummary } from '../../features/patients/data/patient.model';
import { PatientService } from '../../features/patients/data/patient.service';
import { PickerItem, SearchPicker } from '../search-picker/search-picker';

/** Espera depois da última tecla antes de pesquisar (como na lista de pacientes). */
const DEBOUNCE_MS = 300;

/** Pesquisa de pacientes activos do hospital (no servidor), enquanto se escreve. */
@Component({
  selector: 'app-patient-picker',
  imports: [SearchPicker],
  template: `
    <app-search-picker
      label="Pesquisar paciente"
      name="patientSearch"
      placeholder="Nome, processo, BI ou telefone"
      [items]="items()"
      [searching]="searching()"
      [error]="error()"
      [emptyText]="'Nenhum paciente encontrado para «' + lastTerm() + '».'"
      [(term)]="term"
      (termChange)="onType()"
      (enter)="search()"
      (picked)="pick($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientPicker {
  private readonly patients = inject(PatientService);

  readonly picked = output<PatientSummary>();

  protected readonly term = signal('');
  protected readonly lastTerm = signal('');
  protected readonly results = signal<PatientSummary[] | null>(null);
  protected readonly searching = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly items = computed<PickerItem[] | null>(() => {
    const list = this.results();
    return list
      ? list.map((p) => ({
          id: p.id,
          title: p.fullName,
          subtitle: `Processo ${p.recordNumber} · ${p.age} anos · ${GENDER_LABELS[p.gender]}${p.phone ? ' · ' + p.phone : ''}`,
          tone: p.gender === 'FEMALE' ? 'rose' : 'blue',
        }))
      : null;
  });
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected onType(): void {
    clearTimeout(this.timer);
    if (!this.term().trim()) {
      this.results.set(null);
      return;
    }
    this.timer = setTimeout(() => this.search(), DEBOUNCE_MS);
  }

  search(): void {
    clearTimeout(this.timer);
    const term = this.term().trim();
    if (!term) return;
    this.error.set(null);
    this.searching.set(true);
    this.patients.search({ search: term, active: true, size: 8 }).subscribe({
      next: (page) => {
        this.lastTerm.set(term);
        this.searching.set(false);
        this.results.set(page.content);
      },
      error: (err: unknown) => {
        this.searching.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  protected pick(id: string): void {
    const p = this.results()?.find((x) => x.id === id);
    if (!p) return;
    this.results.set(null);
    this.term.set('');
    this.picked.emit(p);
  }
}
