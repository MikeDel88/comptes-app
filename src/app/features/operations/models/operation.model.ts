export type TypeOperation = 'depot' | 'retrait';

export const TYPES_OPERATION: ReadonlyArray<{ valeur: TypeOperation; libelle: string }> = [
  { valeur: 'depot', libelle: 'Dépôt' },
  { valeur: 'retrait', libelle: 'Retrait' },
];

export function libelleTypeOperation(type: TypeOperation): string {
  return TYPES_OPERATION.find((t) => t.valeur === type)?.libelle ?? type;
}

export type MoyenPaiement =
  | 'carte_bancaire'
  | 'virement'
  | 'prelevement'
  | 'cheque'
  | 'especes'
  | 'paiement_mobile'
  | 'autre';

export const MOYENS_PAIEMENT: ReadonlyArray<{ valeur: MoyenPaiement; libelle: string }> = [
  { valeur: 'carte_bancaire', libelle: 'Carte bancaire' },
  { valeur: 'virement', libelle: 'Virement' },
  { valeur: 'prelevement', libelle: 'Prélèvement' },
  { valeur: 'cheque', libelle: 'Chèque' },
  { valeur: 'especes', libelle: 'Espèces' },
  { valeur: 'paiement_mobile', libelle: 'Paiement mobile' },
  { valeur: 'autre', libelle: 'Autre' },
];

export function libelleMoyenPaiement(moyen: MoyenPaiement): string {
  return MOYENS_PAIEMENT.find((m) => m.valeur === moyen)?.libelle ?? moyen;
}

export type StatutOperation = 'en_cours' | 'non_realise' | 'realise';

export const STATUTS_OPERATION: ReadonlyArray<{ valeur: StatutOperation; libelle: string }> = [
  { valeur: 'en_cours', libelle: 'En cours' },
  { valeur: 'non_realise', libelle: 'Non réalisée' },
  { valeur: 'realise', libelle: 'Réalisée' },
];

export function libelleStatutOperation(statut: StatutOperation): string {
  return STATUTS_OPERATION.find((s) => s.valeur === statut)?.libelle ?? statut;
}

export interface Operation {
  id: string;
  compteId: string;
  type: TypeOperation;
  statut: StatutOperation;
  moyenPaiement: MoyenPaiement;
  libelle: string;
  montant: number;
  date: string;
}

export interface OperationCreation {
  compteId: string;
  type: TypeOperation;
  statut: StatutOperation;
  moyenPaiement: MoyenPaiement;
  libelle: string;
  montant: number;
  date: string;
}

export interface OperationModification {
  type: TypeOperation;
  statut: StatutOperation;
  moyenPaiement: MoyenPaiement;
  libelle: string;
  montant: number;
  date: string;
}

export function montantSigne(operation: Pick<Operation, 'type' | 'montant'>): number {
  return operation.type === 'depot' ? operation.montant : -operation.montant;
}

/** Impact effectif sur le solde : seules les opérations réalisées comptent. */
export function impactSurSolde(operation: Pick<Operation, 'type' | 'montant' | 'statut'>): number {
  return operation.statut === 'realise' ? montantSigne(operation) : 0;
}
