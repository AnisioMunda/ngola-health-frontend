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
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { toApiError } from '../../../core/http/api-error';
import { DoctorPicker } from '../../../shared/doctor-picker/doctor-picker';
import { PatientPicker } from '../../../shared/patient-picker/patient-picker';
import { PickedCard } from '../../../shared/picked-card/picked-card';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import { GENDER_LABELS, PatientSummary } from '../../patients/data/patient.model';
import { AppointmentType, TYPE_LABELS, hhmm, isoDate } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';
import { SlotPicker } from '../slot-picker/slot-picker';

/** Nova marcação: paciente, médico, dia e vaga livre (/scheduling/new?date=…&doctorId=…). */
@Component({
  selector: 'app-appointment-form',
  imports: [FormsModule, RouterLink, DatePipe, PatientPicker, DoctorPicker, PickedCard, SlotPicker],
  templateUrl: './appointment-form.html',
  styleUrl: './appointment-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentForm implements OnInit {
  private readonly scheduling = inject(SchedulingService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly date = input<string>();
  readonly doctorId = input<string>();

  protected readonly today = isoDate(new Date());
  protected readonly types = TYPE_LABELS;
  protected readonly typeKeys = Object.keys(TYPE_LABELS) as AppointmentType[];
  protected readonly hhmm = hhmm;
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly patient = signal<PatientSummary | null>(null);
  protected readonly doctor = signal('');
  protected readonly day = signal('');
  protected readonly slot = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected type: AppointmentType = 'CONSULTATION';
  protected reason = '';
  protected notes = '';

  protected readonly genders = GENDER_LABELS;
  protected readonly selectedDoctor = computed(
    () => this.doctors().find((d) => d.id === this.doctor()) ?? null,
  );

  /** "Ana Maria Silva" → "AS". */
  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    return (
      (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  protected readonly ready = computed(
    () => !!this.patient() && !!this.doctor() && !!this.day() && !!this.slot(),
  );

  ngOnInit(): void {
    const date = this.date();
    this.day.set(date && date >= this.today ? date : this.today);
    const me = this.auth.user();
    this.doctor.set(this.doctorId() ?? (me?.roles.includes('DOCTOR') ? me.id : ''));
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  protected submit(): void {
    const patient = this.patient();
    const slot = this.slot();
    if (!patient || !slot) return;
    if (!this.reason.trim()) {
      this.error.set('Indique o motivo.');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.scheduling
      .book({
        patientId: patient.id,
        doctorId: this.doctor(),
        type: this.type,
        date: this.day(),
        startTime: slot,
        reason: this.reason.trim(),
        notes: this.notes.trim() || null,
      })
      .subscribe({
        next: (a) => void this.router.navigate(['/scheduling/appointments', a.id]),
        error: (err: unknown) => {
          this.saving.set(false);
          this.error.set(toApiError(err).message);
        },
      });
  }
}
