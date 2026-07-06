import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CompteService } from '../../services/compte.service';
import { OperationService } from '../../../operations/services/operation.service';
import { Compte, TypeCompte, TYPES_COMPTE, libelleTypeCompte } from '../../models/compte.model';

const BADGE_CLASSES: Record<TypeCompte, string> = {
  courant: 'bg-blue-100 text-blue-800',
  epargne: 'bg-emerald-100 text-emerald-800',
  joint: 'bg-violet-100 text-violet-800',
  titres: 'bg-amber-100 text-amber-800',
};

type Filtre = 'tous' | TypeCompte | 'personnalise';

interface GroupeComptes {
  type: TypeCompte;
  libelle: string;
  comptes: Compte[];
  soldeTotal: number;
}

@Component({
  selector: 'app-compte-list',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './compte-list.html',
})
export class CompteList {
  private readonly compteService = inject(CompteService);
  private readonly operationService = inject(OperationService);

  readonly comptes = this.compteService.comptes;
  readonly confirmationSuppressionId = signal<string | null>(null);

  readonly typesCompte = TYPES_COMPTE;
  readonly libelleType = libelleTypeCompte;

  readonly filtre = signal<Filtre>('tous');
  readonly typesPersonnalises = signal<ReadonlySet<TypeCompte>>(new Set());

  readonly typesVisibles = computed<ReadonlySet<TypeCompte>>(() => {
    const filtre = this.filtre();
    if (filtre === 'tous') {
      return new Set(TYPES_COMPTE.map((t) => t.valeur));
    }
    if (filtre === 'personnalise') {
      const selection = this.typesPersonnalises();
      return selection.size > 0 ? selection : new Set(TYPES_COMPTE.map((t) => t.valeur));
    }
    return new Set([filtre]);
  });

  readonly groupes = computed<GroupeComptes[]>(() => {
    const visibles = this.typesVisibles();
    return TYPES_COMPTE.filter((t) => visibles.has(t.valeur))
      .map((t) => {
        const comptes = this.comptes().filter((c) => c.type === t.valeur);
        return {
          type: t.valeur,
          libelle: t.libelle,
          comptes,
          soldeTotal: comptes.reduce((total, c) => total + c.solde, 0),
        };
      })
      .filter((groupe) => groupe.comptes.length > 0);
  });

  readonly nombreComptesVisibles = computed(() =>
    this.groupes().reduce((total, groupe) => total + groupe.comptes.length, 0),
  );

  nombreParType(type: TypeCompte): number {
    return this.comptes().filter((c) => c.type === type).length;
  }

  choisirFiltre(filtre: Filtre): void {
    this.filtre.set(filtre);
  }

  basculerTypePersonnalise(type: TypeCompte): void {
    this.typesPersonnalises.update((selection) => {
      const suivant = new Set(selection);
      if (suivant.has(type)) {
        suivant.delete(type);
      } else {
        suivant.add(type);
      }
      return suivant;
    });
  }

  badgeClasses(type: TypeCompte): string {
    return BADGE_CLASSES[type];
  }

  nombreEnAttente(compteId: string): number {
    return this.operationService.getEnAttente(compteId).length;
  }

  soldeTheorique(compte: Compte): number {
    return compte.solde + this.operationService.montantEnAttente(compte.id);
  }

  demanderSuppression(id: string): void {
    this.confirmationSuppressionId.set(id);
  }

  annulerSuppression(): void {
    this.confirmationSuppressionId.set(null);
  }

  confirmerSuppression(id: string): void {
    this.operationService.removeByCompte(id);
    this.compteService.remove(id);
    this.confirmationSuppressionId.set(null);
  }
}
