export type TypeCompte = 'courant' | 'epargne' | 'joint' | 'titres';

export const TYPES_COMPTE: ReadonlyArray<{ valeur: TypeCompte; libelle: string }> = [
  { valeur: 'courant', libelle: 'Compte courant' },
  { valeur: 'epargne', libelle: 'Compte épargne' },
  { valeur: 'joint', libelle: 'Compte joint' },
  { valeur: 'titres', libelle: 'Compte-titres' },
];

export function libelleTypeCompte(type: TypeCompte): string {
  return TYPES_COMPTE.find((t) => t.valeur === type)?.libelle ?? type;
}

export interface Compte {
  id: string;
  nom: string;
  type: TypeCompte;
  solde: number;
  dateCreation: string;
}

export interface CompteCreation {
  nom: string;
  type: TypeCompte;
  soldeInitial: number;
}

export interface CompteModification {
  nom: string;
  type: TypeCompte;
}
