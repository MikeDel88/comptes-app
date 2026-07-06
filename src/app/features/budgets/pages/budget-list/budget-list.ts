import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { libelleTypeCompte } from '../../../comptes/models/compte.model';
import { BudgetService } from '../../services/budget.service';
import { Budget, SyntheseBudget, libelleMois, syntheseBudget } from '../../models/budget.model';

interface BudgetAffiche {
  budget: Budget;
  libelleMois: string;
  synthese: SyntheseBudget;
}

interface GroupeCompte {
  compteId: string;
  nomCompte: string;
  typeCompte: string;
  budgets: BudgetAffiche[];
}

@Component({
  selector: 'app-budget-list',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './budget-list.html',
})
export class BudgetList {
  private readonly compteService = inject(CompteService);
  private readonly budgetService = inject(BudgetService);

  readonly groupes = computed<GroupeCompte[]>(() => {
    const parCompte = new Map<string, GroupeCompte>();
    for (const budget of [...this.budgetService.budgets()].sort((a, b) =>
      b.mois.localeCompare(a.mois),
    )) {
      let groupe = parCompte.get(budget.compteId);
      if (!groupe) {
        const compte = this.compteService.getById(budget.compteId);
        groupe = {
          compteId: budget.compteId,
          nomCompte: compte?.nom ?? 'Compte supprimé',
          typeCompte: compte ? libelleTypeCompte(compte.type) : '',
          budgets: [],
        };
        parCompte.set(budget.compteId, groupe);
      }
      groupe.budgets.push({
        budget,
        libelleMois: libelleMois(budget.mois),
        synthese: syntheseBudget(budget),
      });
    }
    return [...parCompte.values()].sort((a, b) => a.nomCompte.localeCompare(b.nomCompte, 'fr'));
  });

  readonly confirmationSuppressionId = signal<string | null>(null);

  demanderSuppression(id: string): void {
    this.confirmationSuppressionId.set(id);
  }

  refuserSuppression(): void {
    this.confirmationSuppressionId.set(null);
  }

  confirmerSuppression(budget: Budget): void {
    this.budgetService.remove(budget.id);
    this.confirmationSuppressionId.set(null);
  }
}
