import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { StatCard } from '../../../shared/ui/stat-card/stat-card';
import {
  GENDER_POLICY_LABELS,
  WARD_TYPE_LABELS,
  WARD_TYPE_META,
  Ward,
  occupancy,
  occupancyLevel,
} from '../data/inpatient.model';
import { InpatientService } from '../data/inpatient.service';

/** Visão geral: ocupação de cada enfermaria; um clique abre o mapa de camas. */
@Component({
  selector: 'app-ward-board',
  imports: [RouterLink, StatCard],
  templateUrl: './ward-board.html',
  styleUrl: './ward-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WardBoard implements OnInit {
  private readonly inpatient = inject(InpatientService);
  private readonly auth = inject(AuthService);

  protected readonly types = WARD_TYPE_LABELS;
  protected readonly genders = GENDER_POLICY_LABELS;
  protected readonly occupancy = occupancy;
  protected readonly level = occupancyLevel;
  protected readonly typeMeta = WARD_TYPE_META;
  protected readonly canManage = computed(() => this.auth.hasAnyRole(ACCESS.wardManage));
  protected readonly canAdmit = computed(() => this.auth.hasAnyRole(ACCESS.admit));
  protected readonly wards = signal<Ward[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly totals = computed(() => {
    const list = this.wards();
    if (!list?.length) return null;
    return list.reduce(
      (t, w) => ({
        beds: t.beds + w.beds,
        occupied: t.occupied + w.occupied,
        available: t.available + w.available,
        cleaning: t.cleaning + w.cleaning,
        maintenance: t.maintenance + w.maintenance,
      }),
      { beds: 0, occupied: 0, available: 0, cleaning: 0, maintenance: 0 },
    );
  });

  protected percent(part: number, total: number): number {
    return total === 0 ? 0 : Math.round((part / total) * 100);
  }

  ngOnInit(): void {
    this.inpatient.wards().subscribe({
      next: (list) => this.wards.set(list),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }
}
