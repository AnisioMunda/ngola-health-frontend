import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { DoctorPicker } from '../../../shared/doctor-picker/doctor-picker';
import { PickedCard } from '../../../shared/picked-card/picked-card';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import {
  Block,
  DAYS,
  DAY_LABELS,
  DayOfWeek,
  Schedule,
  hhmm,
  isoDate,
} from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';

/** Horários semanais (administração/direcção) e ausências (também o próprio médico). */
@Component({
  selector: 'app-schedule-admin',
  imports: [FormsModule, RouterLink, DatePipe, DoctorPicker, PickedCard],
  templateUrl: './schedule-admin.html',
  styleUrl: './schedule-admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScheduleAdmin implements OnInit {
  private readonly scheduling = inject(SchedulingService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);

  protected readonly today = isoDate(new Date());
  protected readonly days = DAY_LABELS;
  protected readonly dayKeys = DAYS;
  protected readonly hhmm = hhmm;
  protected readonly canManage = computed(() => this.auth.hasAnyRole(ACCESS.scheduleManage));
  protected readonly canBlock = computed(() => this.auth.hasAnyRole(ACCESS.scheduleBlock));
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly doctor = signal('');
  protected readonly schedules = signal<Schedule[]>([]);
  protected readonly blocks = signal<Block[]>([]);
  protected readonly affected = signal<Block['affectedAppointments']>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);

  /** Formulários abertos a partir do cabeçalho (como o "Novo horário" do modelo). */
  protected readonly panel = signal<'schedule' | 'block' | null>(null);
  protected readonly slotOptions = [10, 15, 20, 30, 45, 60];
  protected readonly initials = initialsOf;

  /** Horários agrupados por médico, com a grelha da semana (como no modelo). */
  protected readonly groups = computed(() => {
    const byDoctor = new Map<string, Schedule[]>();
    for (const s of this.schedules()) {
      byDoctor.set(s.doctorId, [...(byDoctor.get(s.doctorId) ?? []), s]);
    }
    return [...byDoctor.entries()]
      .map(([doctorId, list]) => ({
        doctorId,
        doctorName: list[0].doctorName,
        specialty: this.doctorOf(doctorId)?.specialty ?? null,
        count: list.length,
        days: DAYS.map((day) => ({
          day,
          schedules: list
            .filter((s) => s.dayOfWeek === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime)),
        })),
      }))
      .sort((a, b) => a.doctorName.localeCompare(b.doctorName));
  });

  protected doctorOf(id: string | null | undefined): Doctor | null {
    return id ? (this.doctors().find((d) => d.id === id) ?? null) : null;
  }

  protected togglePanel(name: 'schedule' | 'block'): void {
    this.panel.set(this.panel() === name ? null : name);
  }

  protected filterBy(doctorId: string): void {
    this.doctor.set(doctorId);
    this.load();
  }

  protected form = {
    doctorId: '',
    dayOfWeek: 'MONDAY' as DayOfWeek,
    startTime: '08:00',
    endTime: '12:00',
    slotMinutes: 30,
    capacity: 1,
  };
  protected blockForm = {
    doctorId: '',
    date: this.today,
    allDay: true,
    startTime: '',
    endTime: '',
    reason: '',
  };

  ngOnInit(): void {
    const me = this.auth.user();
    if (me?.roles.includes('DOCTOR') && !this.canManage()) {
      this.doctor.set(me.id);
      this.blockForm.doctorId = me.id;
    }
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: () => this.doctors.set([]),
    });
    this.load();
  }

  protected preview(): string {
    const [sh, sm] = this.form.startTime.split(':').map(Number);
    const [eh, em] = this.form.endTime.split(':').map(Number);
    const minutes = eh * 60 + em - (sh * 60 + sm);
    const slots = this.form.slotMinutes > 0 ? Math.floor(minutes / this.form.slotMinutes) : 0;
    return minutes > 0 && slots > 0
      ? `${slots} vaga(s) de ${this.form.slotMinutes} min, até ${slots * this.form.capacity} paciente(s) por dia.`
      : 'Verifique as horas e a duração da vaga.';
  }

  protected canRemove(b: Block): boolean {
    return this.canManage() || b.doctorId === this.auth.user()?.id;
  }

  protected load(): void {
    const doctorId = this.doctor() || null;
    this.scheduling.schedules(doctorId).subscribe({
      next: (list) => this.schedules.set(list),
      error: (err: unknown) => this.fail(err),
    });
    this.scheduling.blocks({ doctorId }).subscribe({
      next: (list) => this.blocks.set(list),
      error: (err: unknown) => this.fail(err),
    });
  }

  protected createSchedule(): void {
    this.start();
    this.scheduling
      .createSchedule({
        ...this.form,
        startTime: this.form.startTime,
        endTime: this.form.endTime,
        slotMinutes: Number(this.form.slotMinutes),
        capacity: Number(this.form.capacity),
      })
      .subscribe({
        next: (s) => {
          this.done(`Horário criado: ${this.days[s.dayOfWeek]}, ${s.slotsPerDay} vagas.`);
          this.panel.set(null);
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  protected deactivate(s: Schedule): void {
    this.start();
    this.scheduling.deactivateSchedule(s.id).subscribe({
      next: (r) =>
        this.done(
          r.futureAppointments
            ? `Horário desactivado. ${r.futureAppointments} marcação(ões) futura(s) mantêm-se: reveja-as na agenda.`
            : 'Horário desactivado.',
        ),
      error: (err: unknown) => this.fail(err),
    });
  }

  protected createBlock(): void {
    const f = this.blockForm;
    if (!f.reason.trim()) {
      this.error.set('Indique o motivo da ausência.');
      return;
    }
    this.start();
    this.scheduling
      .createBlock({
        doctorId: f.doctorId || this.auth.user()?.id || '',
        date: f.date,
        startTime: f.allDay ? null : f.startTime || null,
        endTime: f.allDay ? null : f.endTime || null,
        reason: f.reason.trim(),
      })
      .subscribe({
        next: (b) => {
          this.done('Ausência registada.');
          this.affected.set(b.affectedAppointments);
          this.blockForm.reason = '';
          this.panel.set(null);
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  protected removeBlock(b: Block): void {
    this.start();
    this.scheduling.deleteBlock(b.id).subscribe({
      next: () => this.done('Ausência removida.'),
      error: (err: unknown) => this.fail(err),
    });
  }

  private start(): void {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    this.affected.set([]);
  }

  private done(message: string): void {
    this.busy.set(false);
    this.message.set(message);
    this.load();
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.error.set(toApiError(err).message);
  }
}
