import { MoyenPaiement, TypeOperation } from '../../operations/models/operation.model';

/** Saisie minimale pour l'ajout rapide d'une opération depuis la page d'accueil. */
export interface AjoutRapide {
  compteId: string;
  libelle: string;
  montant: number;
  /** Sens de l'opération. Ignoré si une ligne de budget est fournie : le sens vient de la ligne. */
  type: TypeOperation;
  moyenPaiement: MoyenPaiement;
  /** Ligne du budget du mois en cours à laquelle rattacher l'opération (optionnel). */
  ligneBudgetId?: string;
}

/** Date du jour au format `yyyy-MM-dd` attendu par `<input type="date">`. */
export function dateDuJour(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/** Mois courant au format `yyyy-MM`. */
export function moisCourant(): string {
  return dateDuJour().slice(0, 7);
}
