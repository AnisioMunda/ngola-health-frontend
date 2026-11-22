import { Gender } from '../../patients/data/patient.model';
import { Vitals } from '../../episodes/data/episode.model';

export type TriagePriority = 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN' | 'BLUE';
export type TriageStatus = 'WAITING' | 'IN_PROGRESS' | 'COMPLETED' | 'LEFT';

export const PRIORITIES: TriagePriority[] = ['RED', 'ORANGE', 'YELLOW', 'GREEN', 'BLUE'];

/** Tempos-alvo de Manchester (minutos), iguais aos do servidor (app.triage.target-minutes). */
export const PRIORITY_TARGET_MINUTES: Record<TriagePriority, number> = {
  RED: 0,
  ORANGE: 10,
  YELLOW: 60,
  GREEN: 120,
  BLUE: 240,
};

/** Designações do protocolo de Manchester. */
export const PRIORITY_LABELS: Record<TriagePriority, string> = {
  RED: 'Vermelho · Imediato',
  ORANGE: 'Laranja · Muito urgente',
  YELLOW: 'Amarelo · Urgente',
  GREEN: 'Verde · Pouco urgente',
  BLUE: 'Azul · Não urgente',
};

export const TRIAGE_STATUS_LABELS: Record<TriageStatus, string> = {
  WAITING: 'Em espera',
  IN_PROGRESS: 'Em atendimento',
  COMPLETED: 'Concluída',
  LEFT: 'Saiu sem ser atendido',
};

export interface PriorityChange {
  from: TriagePriority;
  to: TriagePriority;
  reason: string;
  changedByName: string | null;
  changedAt: string;
}

export interface Triage {
  id: string;
  queueDate: string;
  queueNumber: number;
  patientId: string | null;
  patientRecordNumber: string | null;
  displayName: string;
  identified: boolean;
  tempAge: number | null;
  tempGender: Gender | null;
  priority: TriagePriority;
  chiefComplaint: string;
  painScale: number | null;
  notes: string | null;
  vitals: Vitals | null;
  status: TriageStatus;
  triagedAt: string;
  triagedByName: string | null;
  calledAt: string | null;
  calledByName: string | null;
  /** Vezes que a senha foi chamada (mais de 1 = chamada de novo). */
  callCount: number;
  lastCalledAt: string | null;
  closedAt: string | null;
  closedByName: string | null;
  episodeId: string | null;
  waitingMinutes: number;
  targetMinutes: number;
  overdue: boolean;
  priorityChanges: PriorityChange[];
  version: number;
}

export interface TriageStats {
  day: string;
  triagedToday: number;
  waiting: number;
  inProgress: number;
  overdue: number;
  leftToday: number;
  waitingByPriority: Record<TriagePriority, number>;
  averageWaitMinutesToday: number | null;
}

export interface CreateTriage {
  patientId: string | null;
  tempName: string | null;
  tempAge: number | null;
  tempGender: Gender | null;
  priority: TriagePriority;
  chiefComplaint: string;
  painScale: number | null;
  notes: string | null;
  vitals: Partial<Vitals> | null;
}

/** Ecrã de chamadas: senha, prioridade e nome (nunca queixas nem dados clínicos). */
export interface CallBoard {
  serverTime: string;
  recent: CalledTicket[];
  waiting: WaitingTicket[];
}

export interface CalledTicket {
  id: string;
  queueNumber: number;
  priority: TriagePriority;
  /** Nome do doente chamado (registado ou provisório), para se reconhecer no ecrã. */
  patientName: string | null;
  calledAt: string;
  /** Muda quando a senha é chamada de novo. */
  callCount: number;
}

export interface WaitingTicket {
  queueNumber: number;
  priority: TriagePriority;
  patientName: string | null;
}
