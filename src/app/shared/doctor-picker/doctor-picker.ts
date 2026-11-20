import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { Doctor } from '../../features/episodes/data/episode.model';
import { PickerItem, SearchPicker } from '../search-picker/search-picker';

/** Sem acentos e em minúsculas, para comparar ("Helena" encontra "helena", "medicina" "Medicina"). */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Pesquisa de médico com o mesmo aspecto da pesquisa de paciente. A lista de médicos é pequena:
 * filtra-se aqui, por nome ou especialidade, e mostra-se toda enquanto não se escreve nada.
 */
@Component({
  selector: 'app-doctor-picker',
  imports: [SearchPicker],
  template: `
    <app-search-picker
      [label]="label()"
      name="doctorSearch"
      placeholder="Nome ou especialidade"
      [items]="items()"
      [emptyText]="'Nenhum médico encontrado para «' + term().trim() + '».'"
      [(term)]="term"
      (enter)="pickFirst()"
      (picked)="pick($event)"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DoctorPicker {
  readonly doctors = input.required<Doctor[]>();
  readonly label = input('Pesquisar médico');
  /** Quantos mostrar de cada vez (a pesquisa encontra os restantes). */
  readonly limit = input(6);
  readonly picked = output<Doctor>();

  protected readonly term = signal('');
  private readonly matches = computed(() => {
    const term = normalize(this.term().trim());
    return this.doctors().filter(
      (d) => !term || normalize(`${d.fullName} ${d.specialty ?? ''}`).includes(term),
    );
  });
  protected readonly items = computed<PickerItem[]>(() =>
    this.matches()
      .slice(0, this.limit())
      .map((d) => ({
        id: d.id,
        title: d.fullName,
        subtitle: d.specialty ?? 'Medicina geral',
        tone: 'teal',
      })),
  );

  protected pick(id: string): void {
    const doctor = this.doctors().find((d) => d.id === id);
    if (!doctor) return;
    this.term.set('');
    this.picked.emit(doctor);
  }

  protected pickFirst(): void {
    const first = this.matches()[0];
    if (first) this.pick(first.id);
  }
}
