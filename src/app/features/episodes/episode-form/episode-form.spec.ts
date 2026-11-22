import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PatientService } from '../../patients/data/patient.service';
import { EpisodeService } from '../data/episode.service';
import { EpisodeForm } from './episode-form';

describe('EpisodeForm', () => {
  let create: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    create = vi.fn().mockReturnValue(of({ id: 'e9' }));
    TestBed.configureTestingModule({
      imports: [EpisodeForm],
      providers: [
        provideRouter([]),
        {
          provide: EpisodeService,
          useValue: {
            create,
            doctors: () => of([{ id: 'd1', fullName: 'Dra. Helena', specialty: 'Cardiologia' }]),
          },
        },
        { provide: PatientService, useValue: { search: vi.fn(), view: vi.fn() } },
      ],
    });
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  function build() {
    const fixture = TestBed.createComponent(EpisodeForm);
    fixture.detectChanges();
    const c = fixture.componentInstance as EpisodeForm & {
      choose(p: unknown): void;
    };
    return { fixture, c, el: fixture.nativeElement as HTMLElement };
  }

  it('mostra os tipos em cartões, sem internamento', () => {
    const { el } = build();
    const labels = [...el.querySelectorAll('.type-card strong')].map((s) => s.textContent?.trim());
    expect(labels).toEqual(['Urgência', 'Consulta externa', 'Cirurgia de ambulatório', 'Exame']);
  });

  it('exige o paciente', () => {
    const { c } = build();
    c.form.patchValue({ reason: 'Febre' });
    c.submit();
    expect(create).not.toHaveBeenCalled();
  });

  it('abre o episódio com o médico escolhido', () => {
    const { c, fixture, el } = build();
    c.choose({ id: 'p1', fullName: 'Ana', recordNumber: '000001', age: 30, gender: 'FEMALE' });
    c.form.patchValue({ type: 'EXAM', reason: ' Análises de rotina ', doctorId: 'd1' });
    fixture.detectChanges();
    expect(el.querySelector('.form-footer')?.textContent).toContain('Dra. Helena');
    c.submit();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'p1',
        type: 'EXAM',
        doctorId: 'd1',
        reason: 'Análises de rotina',
      }),
    );
  });
});
