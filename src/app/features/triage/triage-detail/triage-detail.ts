import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { DoctorPicker } from '../../../shared/doctor-picker/doctor-picker';
import { PatientPicker } from '../../../shared/patient-picker/patient-picker';
import { PickedCard } from '../../../shared/picked-card/picked-card';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { Doctor, Vitals } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import { GENDER_LABELS, PatientSummary } from '../../patients/data/patient.model';
import {
  PRIORITIES,
  PRIORITY_LABELS,
  TRIAGE_STATUS_LABELS,
  Triage,
  TriagePriority,
} from '../data/triage.model';
import { TriageService } from '../data/triage.service';
import { isVitalOutOfRange } from '../data/vital-ranges';

/** Um sinal vital em mosaico; "alert" assinala valores fora do intervalo habitual do adulto. */
export interface VitalTile {
  label: string;
  value: string;
  unit: string;
  alert: boolean;
}

@Component({
  selector: 'app-triage-detail',
  imports: [RouterLink, DatePipe, FormsModule, PatientPicker, DoctorPicker, PickedCard],
  templateUrl: './triage-detail.html',
  styleUrl: './triage-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TriageDetail implements OnInit {
  private readonly triage = inject(TriageService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly statusLabels = TRIAGE_STATUS_LABELS;
  protected readonly genderLabels = GENDER_LABELS;
  protected readonly record = signal<Triage | null>(null);
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly retriaging = signal(false);

  private readonly isStaff = computed(() => this.auth.hasAnyRole(ACCESS.triageStaff));
  private readonly status = computed(() => this.record()?.status);
  protected readonly canAudit = computed(() => this.auth.hasAnyRole(ACCESS.audit));
  protected readonly canRetriage = computed(() => this.status() === 'WAITING' && this.isStaff());
  protected readonly canCall = computed(() => this.status() === 'WAITING' && this.isStaff());
  protected readonly canLeave = computed(
    () => this.status() === 'WAITING' && this.auth.hasAnyRole(ACCESS.triageDesk),
  );
  protected readonly canIdentify = computed(
    () => !!this.record() && !this.record()!.identified && this.isStaff(),
  );
  protected readonly canClose = computed(() => this.status() === 'IN_PROGRESS' && this.isStaff());
  protected readonly canRecall = this.canClose;

  protected newPriority: TriagePriority | '' = '';
  protected reason = '';
  protected doctorId = '';

  /** Fases da triagem, para a linha do tempo. */
  protected readonly steps = computed(() => {
    const t = this.record();
    if (!t) return [];
    const closed = t.status === 'COMPLETED' || t.status === 'LEFT';
    return [
      { label: 'Triado', at: t.triagedAt, by: t.triagedByName, done: true },
      {
        label: t.callCount > 1 ? `Chamado (${t.callCount}×)` : 'Chamado',
        at: t.calledAt,
        by: t.calledByName,
        done: !!t.calledAt,
      },
      {
        label: t.status === 'LEFT' ? 'Saiu sem ser atendido' : 'Concluído',
        at: t.closedAt,
        by: t.closedByName,
        done: closed,
      },
    ];
  });

  /** Sinais vitais registados, em mosaico (só os que têm valor). */
  protected readonly vitalTiles = computed<VitalTile[]>(() => {
    const v = this.record()?.vitals;
    if (!v) return [];
    const tiles: VitalTile[] = [];
    if (v.systolicBp && v.diastolicBp) {
      tiles.push({
        label: 'Tensão arterial',
        value: `${v.systolicBp}/${v.diastolicBp}`,
        unit: 'mmHg',
        alert:
          isVitalOutOfRange('systolicBp', v.systolicBp) ||
          isVitalOutOfRange('diastolicBp', v.diastolicBp),
      });
    }
    const add = (label: string, key: keyof Vitals, unit: string) => {
      const value = v[key];
      if (value !== null && value !== undefined)
        tiles.push({ label, value: `${value}`, unit, alert: isVitalOutOfRange(key, value) });
    };
    add('Frequência cardíaca', 'heartRate', 'bpm');
    add('Frequência respiratória', 'respiratoryRate', 'cpm');
    add('Temperatura', 'temperature', '°C');
    add('Saturação O₂', 'oxygenSaturation', '%');
    add('Peso', 'weightKg', 'kg');
    add('Altura', 'heightCm', 'cm');
    return tiles;
  });

  protected readonly painLevels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  protected selectedDoctor(): Doctor | undefined {
    return this.doctors().find((d) => d.id === this.doctorId);
  }

  protected labelParts(p: TriagePriority): [string, string] {
    const [colour, meaning] = PRIORITY_LABELS[p].split(' · ');
    return [colour, meaning ?? ''];
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  ngOnInit(): void {
    this.triage.view(this.id()).subscribe({
      next: (t) => {
        this.record.set(t);
        this.loading.set(false);
        if (this.isStaff()) {
          this.episodes.doctors().subscribe({ next: (list) => this.doctors.set(list) });
        }
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err).message);
        this.loading.set(false);
      },
    });
  }

  saveRetriage(): void {
    if (!this.newPriority || !this.reason.trim()) {
      this.error.set('Seleccione a nova prioridade e indique o motivo.');
      return;
    }
    this.run(this.triage.changePriority(this.id(), this.newPriority, this.reason.trim()), () => {
      this.retriaging.set(false);
      this.newPriority = '';
      this.reason = '';
    });
  }

  protected identify(p: PatientSummary): void {
    if (!confirm(`Confirmar que o doente é ${p.fullName} (processo ${p.recordNumber})?`)) return;
    this.run(this.triage.identify(this.id(), p.id));
  }

  call(): void {
    this.run(this.triage.call(this.id()));
  }

  /** Volta a anunciar a senha no ecrã de chamadas. */
  recall(): void {
    this.run(this.triage.recall(this.id()));
  }

  openEpisode(): void {
    this.run(this.triage.openEpisode(this.id(), this.doctorId || null));
  }

  complete(): void {
    if (
      !confirm('Concluir a triagem sem abrir episódio (ex.: doente orientado para outro serviço)?')
    )
      return;
    this.run(this.triage.complete(this.id()));
  }

  left(): void {
    if (!confirm('O doente saiu sem ser atendido?')) return;
    this.run(this.triage.left(this.id()));
  }

  private run(action: Observable<Triage>, after?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    action.subscribe({
      next: (t) => {
        this.record.set(t);
        this.busy.set(false);
        after?.();
      },
      error: (err: unknown) => {
        const apiError = toApiError(err);
        const fields = Object.values(apiError.fieldErrors);
        this.error.set(
          fields.length ? `${apiError.message} ${fields.join(' ')}` : apiError.message,
        );
        this.busy.set(false);
      },
    });
  }
}
