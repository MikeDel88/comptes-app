export type SensAbonnement = 'debit' | 'credit';

export const SENS_ABONNEMENT: ReadonlyArray<{ valeur: SensAbonnement; libelle: string }> = [
  { valeur: 'debit', libelle: 'Débit' },
  { valeur: 'credit', libelle: 'Crédit' },
];

export interface Abonnement {
  id: string;
  /** Compte courant ou joint sur lequel le prélèvement a lieu. */
  compteId: string;
  /** Nom de l'abonnement, ex. « Netflix », « Macif ». */
  libelle: string;
  montant: number;
  /** Jour du mois du prélèvement, entre 1 et 31. */
  jourPrelevement: number;
  sens: SensAbonnement;
  /** Un abonnement actif est ajouté automatiquement aux nouveaux budgets de son compte. */
  actif: boolean;
}

export interface AbonnementCreation {
  compteId: string;
  libelle: string;
  montant: number;
  jourPrelevement: number;
  sens: SensAbonnement;
  actif: boolean;
}

export type AbonnementModification = Partial<AbonnementCreation>;

/**
 * Date de prélèvement au format `yyyy-MM-dd` pour un mois `yyyy-MM` donné,
 * en ramenant le jour au dernier jour du mois s'il le dépasse (ex. le 31 en février).
 */
export function datePrelevement(mois: string, jourPrelevement: number): string {
  const [annee, numeroMois] = mois.split('-').map(Number);
  const dernierJour = new Date(annee, numeroMois, 0).getDate();
  const jour = Math.min(jourPrelevement, dernierJour);
  return `${mois}-${String(jour).padStart(2, '0')}`;
}
