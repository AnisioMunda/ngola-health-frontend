import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { toApiError } from '../../../core/http/api-error';
import {
  BED_STATUS_LABELS,
  BED_TYPE_LABELS,
  Bed,
  BedType,
  GENDER_POLICY_LABELS,
  GenderPolicy,
  WARD_TYPE_LABELS,
  WARD_TYPE_META,
  Ward,
  WardType,
} from '../data/inpatient.model';
import { InpatientService } from '../data/inpatient.service';

/** Gestão de enfermarias e camas (administração e direcção). */
@Component({
  selector: 'app-ward-admin',
  imports: [FormsModule, RouterLink],
  templateUrl: './ward-admin.html',
  styleUrl: './ward-admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WardAdmin implements OnInit {
  private readonly inpatient = inject(InpatientService);

  protected readonly wardTypes = WARD_TYPE_LABELS;
  protected readonly wardTypeKeys = Object.keys(WARD_TYPE_LABELS) as WardType[];
  protected readonly genders = GENDER_POLICY_LABELS;
  protected readonly genderKeys = Object.keys(GENDER_POLICY_LABELS) as GenderPolicy[];
  protected readonly bedTypes = BED_TYPE_LABELS;
  protected readonly bedTypeKeys = Object.keys(BED_TYPE_LABELS) as BedType[];
  protected readonly bedStatuses = BED_STATUS_LABELS;
  protected readonly typeMeta = WARD_TYPE_META;
  protected readonly wards = signal<Ward[]>([]);
  protected readonly beds = signal<Record<string, Bed[]>>({});
  protected readonly editing = signal<Ward | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly newBed: Record<string, string> = {};
  protected readonly newBedType: Record<string, BedType> = {};
  protected form = this.emptyForm();

  ngOnInit(): void {
    this.load();
  }

  protected edit(w: Ward): void {
    this.editing.set(w);
    this.form = {
      code: w.code,
      name: w.name,
      type: w.type,
      genderPolicy: w.genderPolicy,
      floor: w.floor ?? '',
    };
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected resetForm(): void {
    this.editing.set(null);
    this.form = this.emptyForm();
  }

  protected saveWard(): void {
    const editing = this.editing();
    const request = {
      ...this.form,
      floor: this.form.floor.trim() || null,
      notes: editing?.notes ?? null,
      version: editing?.version ?? null,
    };
    this.run(
      editing ? this.inpatient.updateWard(editing.id, request) : this.inpatient.createWard(request),
      editing ? 'Enfermaria guardada.' : 'Enfermaria criada.',
      () => this.resetForm(),
    );
  }

  protected toggleWard(w: Ward): void {
    this.run(
      this.inpatient.setWardActive(w.id, !w.active),
      w.active ? 'Enfermaria desactivada.' : 'Enfermaria activada.',
    );
  }

  protected addBed(w: Ward): void {
    this.run(
      this.inpatient.createBed(w.id, this.newBed[w.id].trim(), this.newBedType[w.id] ?? 'STANDARD'),
      'Cama adicionada.',
      () => (this.newBed[w.id] = ''),
    );
  }

  protected toggleBed(w: Ward, b: Bed): void {
    this.run(
      this.inpatient.setBedActive(b.id, !b.active),
      b.active ? 'Cama desactivada.' : 'Cama activada.',
    );
  }

  private run(request: Observable<unknown>, success: string, after?: () => void): void {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.message.set(success);
        after?.();
        this.load();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  private load(): void {
    this.inpatient.wards(true).subscribe({
      next: (list) => {
        this.wards.set(list);
        for (const w of list) {
          this.newBedType[w.id] ??= 'STANDARD';
          this.inpatient.map(w.id, true).subscribe({
            next: (m) => this.beds.update((all) => ({ ...all, [w.id]: m.beds })),
          });
        }
      },
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  private emptyForm() {
    return {
      code: '',
      name: '',
      type: 'GENERAL' as WardType,
      genderPolicy: 'MIXED' as GenderPolicy,
      floor: '',
    };
  }
}
