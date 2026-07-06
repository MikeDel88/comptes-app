export type TypeLigneBudget = 'revenu' | 'depense';

export const TYPES_LIGNE_BUDGET: ReadonlyArray<{ valeur: TypeLigneBudget; libelle: string }> = [
  { valeur: 'revenu', libelle: 'Revenu' },
  { valeur: 'depense', libelle: 'Dépense' },
];

export interface LigneBudget {
  id: string;
  type: TypeLigneBudget;
  libelle: string;
  montant: number;
  /**
   * Date prévue de l'encaissement ou du paiement, au format `yyyy-MM-dd`.
   * Absente pour les lignes issues d'une enveloppe, dépensées tout au long du mois.
   */
  date?: string;
  /** Revenu encaissé ou dépense payée. Pour un virement programmé : virement exécuté. */
  pointee: boolean;
  /**
   * Compte destinataire lorsqu'une dépense est un virement programmé
   * (ex. épargne mensuelle). Pointer la ligne exécute réellement le virement.
   */
  compteDestinationId?: string;
  /** Virement créé lors du pointage de la ligne, pour pouvoir l'annuler au dépointage. */
  virementId?: string;
  /** Opération bancaire créée depuis la ligne sur le compte budgété. */
  operationId?: string;
  /** Opérations créées au fil du mois pour une ligne d'enveloppe (plusieurs possibles). */
  operationIds?: string[];
}

export interface Budget {
  id: string;
  /** Compte courant ou joint auquel le budget est rattaché. */
  compteId: string;
  /** Mois budgété, au format `yyyy-MM`. */
  mois: string;
  lignes: LigneBudget[];
}

export interface BudgetCreation {
  compteId: string;
  mois: string;
}

export interface LigneBudgetCreation {
  type: TypeLigneBudget;
  libelle: string;
  montant: number;
  date: string;
  compteDestinationId?: string;
}

export interface SyntheseBudget {
  totalRevenus: number;
  totalDepenses: number;
  depensesPayees: number;
  /** Dépenses prévues mais pas encore payées. */
  resteAPayer: number;
  /** Total des dépenses sans date, issues des enveloppes. */
  totalEnveloppes: number;
  /** Reste à vivre : ce qu'il reste (dépenses possibles) une fois que tout est payé. */
  resteAVivre: number;
  /** Reste à vivre en ne comptant pas les enveloppes dans les dépenses. */
  resteAVivreHorsEnveloppes: number;
}

export function syntheseBudget(budget: Budget): SyntheseBudget {
  const totalRevenus = budget.lignes
    .filter((ligne) => ligne.type === 'revenu')
    .reduce((somme, ligne) => somme + ligne.montant, 0);
  const depenses = budget.lignes.filter((ligne) => ligne.type === 'depense');
  const totalDepenses = depenses.reduce((somme, ligne) => somme + ligne.montant, 0);
  const depensesPayees = depenses
    .filter((ligne) => ligne.pointee)
    .reduce((somme, ligne) => somme + ligne.montant, 0);
  // Les lignes sans date sont celles issues des enveloppes.
  const totalEnveloppes = depenses
    .filter((ligne) => !ligne.date)
    .reduce((somme, ligne) => somme + ligne.montant, 0);
  return {
    totalRevenus,
    totalDepenses,
    depensesPayees,
    resteAPayer: totalDepenses - depensesPayees,
    totalEnveloppes,
    resteAVivre: totalRevenus - totalDepenses,
    resteAVivreHorsEnveloppes: totalRevenus - (totalDepenses - totalEnveloppes),
  };
}

/** Libellé lisible d'un mois `yyyy-MM`, ex. « juillet 2026 ». */
export function libelleMois(mois: string): string {
  const [annee, numeroMois] = mois.split('-').map(Number);
  const date = new Date(annee, numeroMois - 1, 1);
  return new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date);
}
