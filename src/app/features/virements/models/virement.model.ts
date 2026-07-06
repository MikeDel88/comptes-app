export interface Virement {
  id: string;
  compteSourceId: string;
  compteDestinationId: string;
  libelle: string;
  montant: number;
  date: string;
  /** Opération de retrait créée sur le compte source. */
  operationDebitId: string;
  /** Opération de dépôt créée sur le compte destination. */
  operationCreditId: string;
}

export interface VirementCreation {
  compteSourceId: string;
  compteDestinationId: string;
  libelle: string;
  montant: number;
  date: string;
}
