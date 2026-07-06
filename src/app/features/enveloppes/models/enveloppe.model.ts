export interface Enveloppe {
  id: string;
  /** Compte courant ou joint dont les budgets recevront l'enveloppe. */
  compteId: string;
  /** Nom de l'enveloppe, ex. « Courses », « Loisirs ». */
  libelle: string;
  montant: number;
  /** Une enveloppe active est ajoutée automatiquement aux nouveaux budgets de son compte. */
  actif: boolean;
}

export interface EnveloppeCreation {
  compteId: string;
  libelle: string;
  montant: number;
  actif: boolean;
}

export type EnveloppeModification = Partial<EnveloppeCreation>;
