import { registerLocaleData } from '@angular/common';
import localePtAo from '@angular/common/locales/pt-AO';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { EpisodeService } from '../../episodes/data/episode.service';
import { PatientSummary } from '../../patients/data/patient.model';
import { SchedulingService } from '../data/scheduling.service';
import { AppointmentForm } from './appointment-form';

registerLocaleData(localePtAo);

function render() {
  const scheduling = {
    availability: vi.fn().mockReturnValue(
      of({
        date: '2099-01-05',
        doctorId: 'd1',
        doctorName: 'Dr. Paulo',
        slots: [],
        freeSlots: 0,
        blocks: [],
      }),
    ),
    book: vi.fn().mockReturnValue(of({ id: 'a1' })),
  };
  TestBed.configureTestingModule({
    imports: [AppointmentForm],
    providers: [
      provideRouter([]),
      { provide: LOCALE_ID, useValue: 'pt-AO' },
      { provide: SchedulingService, useValue: scheduling },
      {
        provide: EpisodeService,
        useValue: {
          doctors: () =>
            of([{ id: 'd1', fullName: 'Dr. Paulo Neto', specialty: 'Medicina Interna' }]),
        },
      },
      { provide: AuthService, useValue: { user: () => ({ id: 'u1', roles: ['RECEPTIONIST'] }) } },
    ],
  });
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(AppointmentForm);
  fixture.componentRef.setInput('date', '2099-01-05');
  fixture.componentRef.setInput('doctorId', 'd1');
  fixture.detectChanges();
  return { fixture, scheduling, el: fixture.nativeElement as HTMLElement };
}

describe('AppointmentForm', () => {
  it('diz o que falta e só marca com doente, vaga e motivo', () => {
    const { fixture, scheduling, el } = render();
    const c = fixture.componentInstance as any;
    const hint = () => el.querySelector('.footer-hint')?.textContent?.trim();
    const submit = () => el.querySelector<HTMLButtonElement>('.form-footer button.btn-primary')!;
    expect(hint()).toBe('Falta escolher o doente.');
    expect(submit().disabled).toBe(true);

    c.patient.set({
      id: 'p1',
      fullName: 'Ana Silva',
      recordNumber: '000001',
      age: 30,
      gender: 'FEMALE',
    } as PatientSummary);
    fixture.detectChanges();
    expect(hint()).toBe('Falta escolher uma vaga livre.');
    expect(el.querySelector('.chosen')?.textContent).toContain('Ana Silva');

    c.slot.set('09:30:00');
    fixture.detectChanges();
    expect(hint()).toBe('Tudo pronto: confirme a marcação.');
    expect(submit().textContent).toContain('Confirmar marcação às 09:30');
    expect(el.querySelector('.summary')?.textContent).toContain('Dr. Paulo Neto');

    // Sem motivo não envia.
    submit().click();
    fixture.detectChanges();
    expect(scheduling.book).not.toHaveBeenCalled();
    expect(el.querySelector('.alert-error')?.textContent).toContain('Indique o motivo');

    c.reason = 'Dor lombar';
    submit().click();
    expect(scheduling.book).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'p1',
        doctorId: 'd1',
        startTime: '09:30:00',
        reason: 'Dor lombar',
      }),
    );
  });
});
