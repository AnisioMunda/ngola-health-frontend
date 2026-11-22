import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import {
  BED_STATUS_LABELS,
  BED_TYPE_LABELS,
  Bed,
  BedStatus,
  GENDER_POLICY_LABELS,
  WARD_TYPE_LABELS,
  WARD_TYPE_META,
  Ward,
  WardMap as WardMapData,
  daysSince,
  occupancy,
  occupancyLevel,
} from '../data/inpatient.model';
import { GENDER_LABELS } from '../../patients/data/patient.model';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { InpatientService } from '../data/inpatient.service';

/** Mapa de camas: estado, doente e acções rápidas (internar, limpeza, abrir internamento). */
@Component({
  selector: 'app-ward-map',
  imports: [RouterLink, DatePipe],
  templateUrl: './ward-map.html',
  styleUrl: './ward-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WardMap {
  private readonly inpatient = inject(InpatientService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly statuses = BED_STATUS_LABELS;
  protected readonly bedTypes = BED_TYPE_LABELS;
  protected readonly genders = GENDER_POLICY_LABELS;
  protected readonly patientGenders = GENDER_LABELS;
  protected readonly wardTypes = WARD_TYPE_LABELS;
  protected readonly typeMeta = WARD_TYPE_META;
  protected readonly occupancy = occupancy;
  protected readonly level = occupancyLevel;
  protected readonly daysSince = daysSince;
  protected readonly statusKeys: BedStatus[] = ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'];
  /** Outras enfermarias, para saltar entre mapas. */
  protected readonly wards = signal<Ward[]>([]);
  /** Filtro por estado (null = todas as camas). */
  protected readonly filter = signal<BedStatus | null>(null);
  protected readonly visibleBeds = computed(() => {
    const beds = this.map()?.beds ?? [];
    const f = this.filter();
    return f ? beds.filter((b) => b.status === f) : beds;
  });
  protected readonly counts = computed(() => {
    const c: Record<BedStatus, number> = { AVAILABLE: 0, OCCUPIED: 0, CLEANING: 0, MAINTENANCE: 0 };
    for (const b of this.map()?.beds ?? []) c[b.status]++;
    return c;
  });
  protected readonly canAdmit = computed(() => this.auth.hasAnyRole(ACCESS.admit));
  protected readonly canKeep = computed(() => this.auth.hasAnyRole(ACCESS.bedKeep));
  protected readonly map = signal<WardMapData | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // O mesmo ecrã serve todas as enfermarias: recarrega quando muda o id da rota.
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.map.set(null);
        this.filter.set(null);
        this.error.set(null);
        this.load(id);
      });
    });
    this.inpatient
      .wards?.()
      .subscribe({ next: (list) => this.wards.set(list), error: () => undefined });
  }

  protected toggleFilter(status: BedStatus): void {
    this.filter.update((f) => (f === status ? null : status));
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  protected setStatus(b: Bed, status: BedStatus): void {
    this.busy.set(true);
    this.error.set(null);
    this.inpatient.setBedStatus(b.id, status).subscribe({
      next: () => {
        this.busy.set(false);
        this.load(this.id());
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  private load(id: string): void {
    this.inpatient.map(id).subscribe({
      next: (m) => this.map.set(m),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }
}
