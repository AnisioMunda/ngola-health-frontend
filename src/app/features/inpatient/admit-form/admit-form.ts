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
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { toApiError } from '../../../core/http/api-error';
import { DoctorPicker } from '../../../shared/doctor-picker/doctor-picker';
import { PatientPicker } from '../../../shared/patient-picker/patient-picker';
import { PickedCard } from '../../../shared/picked-card/picked-card';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import { PatientSummary } from '../../patients/data/patient.model';
import { PatientService } from '../../patients/data/patient.service';
import {
  BED_TYPE_LABELS,
  Bed,
  GENDER_POLICY_LABELS,
  WARD_TYPE_LABELS,
  WARD_TYPE_META,
  Ward,
} from '../data/inpatient.model';
import { InpatientService } from '../data/inpatient.service';

/**
 * Internar (/inpatient/admit?patientId=…&originEpisodeId=…&wardId=…&bedId=…). Só mostra
 * enfermarias compatíveis com o sexo do doente e camas livres.
 */
@Component({
  selector: 'app-admit-form',
  imports: [FormsModule, RouterLink, PatientPicker, PickedCard, DoctorPicker],
  templateUrl: './admit-form.html',
  styleUrl: './admit-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdmitForm implements OnInit {
  private readonly inpatient = inject(InpatientService);
  private readonly patients = inject(PatientService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly patientId = input<string>();
  readonly originEpisodeId = input<string>();
  readonly wardId = input<string>();
  readonly bedId = input<string>();

  protected readonly genders = GENDER_POLICY_LABELS;
  protected readonly bedTypes = BED_TYPE_LABELS;
  protected readonly wardTypes = WARD_TYPE_LABELS;
  protected readonly typeMeta = WARD_TYPE_META;
  protected readonly today = new Date().toISOString().slice(0, 10);
  protected readonly patient = signal<PatientSummary | null>(null);
  protected readonly wards = signal<Ward[]>([]);
  protected readonly beds = signal<Bed[]>([]);
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly ward = signal('');
  protected readonly bed = signal('');
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected doctorId = '';
  protected expected = '';
  protected reason = '';

  protected readonly suitableWards = computed(() => {
    const gender = this.patient()?.gender;
    return this.wards().filter(
      (w) => w.genderPolicy === 'MIXED' || !gender || w.genderPolicy === gender,
    );
  });
  protected readonly freeBeds = computed(() =>
    this.beds().filter((b) => b.active && b.status === 'AVAILABLE'),
  );

  protected readonly selectedWard = computed(() => this.wards().find((w) => w.id === this.ward()));
  protected readonly selectedBed = computed(() => this.beds().find((b) => b.id === this.bed()));

  protected selectedDoctor(): Doctor | undefined {
    return this.doctors().find((d) => d.id === this.doctorId);
  }

  protected initials(name: string): string {
    return initialsOf(name);
  }

  protected patientDetail(p: PatientSummary): string {
    return `Processo ${p.recordNumber} · ${p.age} anos`;
  }

  ngOnInit(): void {
    this.doctorId = this.auth.user()?.id ?? '';
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: () => this.doctors.set([]),
    });
    this.inpatient.wards().subscribe({
      next: (list) => this.wards.set(list),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
    const patientId = this.patientId();
    if (patientId) {
      this.patients.view(patientId).subscribe({
        next: (p) => this.patient.set(p),
        error: (err: unknown) => this.error.set(toApiError(err).message),
      });
    }
    const wardId = this.wardId();
    if (wardId) this.selectWard(wardId, this.bedId() ?? '');
  }

  protected selectWard(wardId: string, bedId = ''): void {
    this.ward.set(wardId);
    this.bed.set('');
    this.beds.set([]);
    if (!wardId) return;
    this.inpatient.map(wardId).subscribe({
      next: (m) => {
        this.beds.set(m.beds);
        if (bedId && m.beds.some((b) => b.id === bedId && b.status === 'AVAILABLE')) {
          this.bed.set(bedId);
        }
      },
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  protected submit(): void {
    const patient = this.patient();
    if (!patient || !this.bed()) return;
    if (!this.reason.trim()) {
      this.error.set('Indique o motivo do internamento.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.inpatient
      .admit({
        patientId: patient.id,
        bedId: this.bed(),
        responsibleDoctorId: this.doctorId || null,
        originEpisodeId: this.originEpisodeId() ?? null,
        reason: this.reason.trim(),
        expectedDischargeDate: this.expected || null,
      })
      .subscribe({
        next: (a) => void this.router.navigate(['/inpatient/admissions', a.id]),
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(toApiError(err).message);
        },
      });
  }
}
