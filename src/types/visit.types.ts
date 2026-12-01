export type VisitStatus = 'NOT_STARTED' | 'ONGOING' | 'FINALIZED';
export type VisitType = 'INITIAL' | 'REINSPECTION';

export interface Building {
  name: string;
}

export interface Apartment {
  identifier: string;
  floor: number;
  block: string;
  building: Building;
}

export interface Visit {
  id: number;
  type: VisitType;
  status: VisitStatus;
  inspectorId: number | null;
  parentVisitId: number | null;
  scheduledFor: string | null;
  createdAt: string;
  apartment: Apartment;
}

export interface Photo {
  id: number;
  url: string;
}

export interface NonConformity {
  id: number;
  description: string;
  resolvedAt: string | null;
  resolvedById: number | null;
  photos: Photo[];
}

export interface VisitItem {
  id: number;
  serviceId: number;
  serviceName: string;
  status: 'OK' | 'NOK' | null;
  nonConformity: NonConformity | null;
  revisitPhotos: Photo[];
  revisitValidation: {
    status: 'PENDING_AI' | 'AI_APPROVED' | 'NEEDS_HUMAN' | 'HUMAN_APPROVED' | 'HUMAN_REJECTED';
  } | null;
}

export interface Room {
  id: number;
  name: string;
  isComplete: boolean;
  items: VisitItem[];
}

export interface Inspector {
  id: number;
  name: string;
}

export interface VisitDetail extends Visit {
  checklistId: number;
  observations: string | null;
  finalizedAt: string | null;
  signatureUrl: string | null;
  inspector: Inspector | null;
  rooms: Room[];
}
