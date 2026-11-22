export type EpisodeType = 'EMERGENCY' | 'OUTPATIENT' | 'INPATIENT' | 'OUTPATIENT_SURGERY' | 'EXAM';
export type EpisodeStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export const TYPE_LABELS: Record<EpisodeType, string> = {
  EMERGENCY: 'Urgência',
  OUTPATIENT: 'Consulta externa',
  INPATIENT: 'Internamento',
  OUTPATIENT_SURGERY: 'Cirurgia de ambulatório',
  EXAM: 'Exame',
};

export const STATUS_LABELS: Record<EpisodeStatus, string> = {
  SCHEDULED: 'Agendado',
  IN_PROGRESS: 'Em curso',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
};

export interface EpisodeSummary {
  id: string;
  patientId: string;
  patientName: string | null;
  patientRecordNumber: string | null;
  type: EpisodeType;
  status: EpisodeStatus;
  scheduledAt: string;
  reason: string;
  doctorId: string | null;
  doctorName: string | null;
}

export interface Vitals {
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  temperature: number | null;
  oxygenSaturation: number | null;
  weightKg: number | null;
  heightCm: number | null;
}

export interface Episode extends EpisodeSummary {
  symptoms: string | null;
  diagnosis: string | null;
  clinicalNotes: string | null;
  vitals: (Vitals & { recordedAt: string; recordedByName: string | null }) | null;
  startedAt: string | null;
  startedByName: string | null;
  completedAt: string | null;
  completedByName: string | null;
  cancelledAt: string | null;
  cancelledByName: string | null;
  cancellationReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface EpisodeSearch {
  status?: EpisodeStatus[];
  patientId?: string;
  doctorId?: string;
  type?: EpisodeType;
  from?: string;
  to?: string;
  order?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export interface Doctor {
  id: string;
  fullName: string;
  specialty: string | null;
}

/** Cor, ícone (caminho SVG 24×24) e explicação de cada tipo, para a lista e o formulário. */
export const TYPE_META: Record<EpisodeType, { tone: string; icon: string; hint: string }> = {
  EMERGENCY: {
    tone: 'rose',
    icon: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10ZM12 9v5M9.5 11.5h5',
    hint: 'Atendimento urgente; normalmente aberto a partir da triagem.',
  },
  OUTPATIENT: {
    tone: 'blue',
    icon: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2M20 11a2 2 0 1 0 0 0',
    hint: 'Consulta programada ou sem marcação.',
  },
  INPATIENT: {
    tone: 'violet',
    icon: 'M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-6v3M7 11.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
    hint: 'Aberto no módulo de Internamento.',
  },
  OUTPATIENT_SURGERY: {
    tone: 'amber',
    icon: 'm14 4 6 6-9.5 9.5H4.5v-6L14 4ZM12 6l6 6',
    hint: 'Procedimento com alta no mesmo dia.',
  },
  EXAM: {
    tone: 'teal',
    icon: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 14h9',
    hint: 'Exame ou meio complementar de diagnóstico.',
  },
};
