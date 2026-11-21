import { registerLocaleData } from '@angular/common';
import localePtAo from '@angular/common/locales/pt-AO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { Role } from '../../../core/auth/roles';
import { EpisodeService } from '../../episodes/data/episode.service';
import { Schedule } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';
import { ScheduleAdmin } from './schedule-admin';

registerLocaleData(localePtAo);

const DOCTORS = [
  { id: 'd1', fullName: 'Dr. Paulo Neto', specialty: 'Medicina Interna' },
  { id: 'd2', fullName: 'Dra. Helena Kiala', specialty: 'Pediatria' },
];

function schedule(
  id: string,
  doctorId: string,
  day: Schedule['dayOfWeek'],
  start: string,
): Schedule {
  return {
    id,
    doctorId,
    doctorName: DOCTORS.find((d) => d.id === doctorId)!.fullName,
    dayOfWeek: day,
    startTime: start,
    endTime: '12:00:00',
    slotMinutes: 30,
    capacity: 1,
    slotsPerDay: 8,
    active: true,
    futureAppointments: null,
  };
}

function render() {
  const scheduling = {
    schedules: vi
      .fn()
      .mockReturnValue(
        of([
          schedule('s1', 'd1', 'MONDAY', '08:00:00'),
          schedule('s2', 'd1', 'WEDNESDAY', '08:00:00'),
          schedule('s3', 'd2', 'TUESDAY', '08:00:00'),
        ]),
      ),
    blocks: vi.fn().mockReturnValue(of([])),
    createSchedule: vi.fn().mockReturnValue(of(schedule('s4', 'd2', 'FRIDAY', '08:00:00'))),
  };
  const roles: Role[] = ['MANAGER'];
  TestBed.configureTestingModule({
    imports: [ScheduleAdmin],
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'pt-AO' },
      { provide: SchedulingService, useValue: scheduling },
      { provide: EpisodeService, useValue: { doctors: () => of(DOCTORS) } },
      {
        provide: AuthService,
        useValue: {
          user: () => ({ id: 'u1', roles }),
          hasAnyRole: (allowed: readonly Role[]) => roles.some((r) => allowed.includes(r)),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(ScheduleAdmin);
  fixture.detectChanges();
  return { fixture, scheduling, el: fixture.nativeElement as HTMLElement };
}

describe('ScheduleAdmin', () => {
  it('agrupa os horários por médico, na grelha da semana', () => {
    const { el } = render();
    const cards = [...el.querySelectorAll('.doctor-card')];
    expect(cards.map((c) => c.querySelector('strong')?.textContent)).toEqual([
      'Dr. Paulo Neto',
      'Dra. Helena Kiala',
    ]);
    expect(cards[0].querySelector('.count')?.textContent).toContain('2 horário(s)');
    const monday = cards[0].querySelectorAll('.week__day')[0];
    expect(monday.textContent).toContain('08:00–12:00');
    expect(monday.textContent).toContain('8 × 30 min');
  });

  it('novo horário: escolhe o médico pela pesquisa e o dia em botões', () => {
    const { fixture, scheduling, el } = render();
    [...el.querySelectorAll<HTMLButtonElement>('.header-actions button')]
      .find((b) => b.textContent?.includes('Novo horário'))!
      .click();
    fixture.detectChanges();
    const form = el.querySelector('form.form-card')!;
    const helena = [...form.querySelectorAll<HTMLButtonElement>('.candidate')].find((b) =>
      b.textContent?.includes('Helena'),
    )!;
    helena.click();
    fixture.detectChanges();
    expect(form.querySelector('app-picked-card')?.textContent).toContain('Dra. Helena Kiala');

    [...form.querySelectorAll<HTMLButtonElement>('.chip-option')]
      .find((b) => b.textContent?.trim() === 'Sex')!
      .click();
    fixture.detectChanges();
    form.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    expect(scheduling.createSchedule).toHaveBeenCalledWith(
      expect.objectContaining({ doctorId: 'd2', dayOfWeek: 'FRIDAY', slotMinutes: 30 }),
    );
  });
});
