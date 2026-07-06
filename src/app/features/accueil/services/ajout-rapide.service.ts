import { Injectable, inject } from '@angular/core';
import { Budget, LigneBudget } from '../../budgets/models/budget.model';
import { BudgetService } from '../../budgets/services/budget.service';
import { OperationService } from '../../operations/services/operation.service';
import { AjoutRapide, dateDuJour, moisCourant } from '../models/ajout-rapide.model';

@Injectable({ providedIn: 'root' })
export class AjoutRapideService {
  private readonly budgetService = inject(BudgetService);
  private readonly operationService = inject(OperationService);

  /** Budget du mois en cours pour un compte, s'il existe. */
  budgetDuMois(compteId: string): Budget | undefined {
    return this.budgetService.getByCompteEtMois(compteId, moisCourant());
  }

  /**
   * Lignes du budget du mois en cours pouvant recevoir l'opération ajoutée :
   * les enveloppes (plusieurs opérations possibles) et les lignes datées sans
   * opération déjà créée. Les virements programmés sont exclus.
   */
  lignesDisponibles(compteId: string): LigneBudget[] {
    const budget = this.budgetDuMois(compteId);
    if (!budget) {
      return [];
    }
    return budget.lignes.filter(
      (ligne) => !ligne.compteDestinationId && (!ligne.date || !ligne.operationId),
    );
  }

  /**
   * Ajoute une opération avec le statut « en cours » et la date du jour.
   * Si une ligne de budget est fournie, l'opération est créée via le budget
   * (le sens vient alors de la ligne) et lui reste rattachée.
   */
  ajouter(input: AjoutRapide): void {
    const commun = {
      libelle: input.libelle,
      montant: input.montant,
      date: dateDuJour(),
      statut: 'en_cours' as const,
      moyenPaiement: input.moyenPaiement,
    };

    if (!input.ligneBudgetId) {
      this.operationService.create({ compteId: input.compteId, type: input.type, ...commun });
      return;
    }

    const budget = this.budgetDuMois(input.compteId);
    const ligne = budget?.lignes.find((l) => l.id === input.ligneBudgetId);
    if (!budget || !ligne) {
      throw new Error('La ligne du budget du mois en cours est introuvable.');
    }
    if (ligne.date) {
      this.budgetService.creerOperationPourLigne(budget.id, ligne.id, commun);
    } else {
      this.budgetService.creerOperationPourEnveloppe(budget.id, ligne.id, commun);
    }
  }
}
