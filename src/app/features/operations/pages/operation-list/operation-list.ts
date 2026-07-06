import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Budget, LigneBudget, libelleMois } from '../../../budgets/models/budget.model';
import { BudgetService } from '../../../budgets/services/budget.service';
import { CompteService } from '../../../comptes/services/compte.service';
import { OperationService } from '../../services/operation.service';
import {
  Operation,
  STATUTS_OPERATION,
  StatutOperation,
  TypeOperation,
  libelleMoyenPaiement,
  libelleStatutOperation,
  libelleTypeOperation,
  montantSigne,
} from '../../models/operation.model';

const BADGE_CLASSES: Record<TypeOperation, string> = {
  depot: 'bg-emerald-100 text-emerald-800',
  retrait: 'bg-rose-100 text-rose-800',
};

const STATUT_BADGE_CLASSES: Record<StatutOperation, string> = {
  en_cours: 'bg-amber-100 text-amber-800',
  non_realise: 'bg-slate-100 text-slate-600',
  realise: 'bg-blue-100 text-blue-800',
};

const ORDRE_STATUT: Record<StatutOperation, number> = {
  en_cours: 0,
  non_realise: 1,
  realise: 2,
};

// Débit (retrait) avant crédit (dépôt).
const ORDRE_SENS: Record<TypeOperation, number> = {
  retrait: 0,
  depot: 1,
};

interface GroupeOperations {
  date: string;
  operations: Operation[];
  total: number;
}

function dateDuJour(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-operation-list',
  imports: [RouterLink, DatePipe, DecimalPipe, NgTemplateOutlet],
  templateUrl: './operation-list.html',
})
export class OperationList {
  private readonly route = inject(ActivatedRoute);
  private readonly compteService = inject(CompteService);
  private readonly operationService = inject(OperationService);
  private readonly budgetService = inject(BudgetService);

  private readonly compteId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('compteId')!)),
    { requireSync: true },
  );

  readonly compte = computed(() => this.compteService.getById(this.compteId()));
  readonly operations = computed(() => this.operationService.getByCompte(this.compteId()));

  /** Opérations regroupées par date (la plus récente d'abord), triées par statut puis sens. */
  readonly groupes = computed<GroupeOperations[]>(() => {
    const parDate = new Map<string, Operation[]>();
    for (const operation of this.operations()) {
      const groupe = parDate.get(operation.date);
      if (groupe) {
        groupe.push(operation);
      } else {
        parDate.set(operation.date, [operation]);
      }
    }
    return [...parDate.entries()].map(([date, operations]) => ({
      date,
      operations: operations.sort(
        (a, b) =>
          ORDRE_STATUT[a.statut] - ORDRE_STATUT[b.statut] ||
          ORDRE_SENS[a.type] - ORDRE_SENS[b.type],
      ),
      total: operations.reduce((total, operation) => total + montantSigne(operation), 0),
    }));
  });

  /** Groupes de dates futures, la plus proche d'abord. */
  readonly groupesAVenir = computed(() => {
    const aujourdhui = dateDuJour();
    return this.groupes()
      .filter((groupe) => groupe.date > aujourdhui)
      .reverse();
  });

  /** Groupes du jour et passés, du plus récent au plus ancien. */
  readonly groupesPasses = computed(() => {
    const aujourdhui = dateDuJour();
    return this.groupes().filter((groupe) => groupe.date <= aujourdhui);
  });

  readonly confirmationSuppressionId = signal<string | null>(null);

  /** Opération dont le panneau de rattachement au budget est ouvert. */
  readonly rattachementOuvertId = signal<string | null>(null);
  /** Mois recherché (`yyyy-MM`) pour trouver le budget à rattacher. */
  readonly moisRecherche = signal('');
  readonly ligneChoisieId = signal('');
  readonly erreurRattachement = signal<string | null>(null);

  /** Budget du compte pour le mois recherché, s'il existe. */
  readonly budgetRecherche = computed<Budget | undefined>(() => {
    const mois = this.moisRecherche();
    return mois ? this.budgetService.getByCompteEtMois(this.compteId(), mois) : undefined;
  });

  /** Lignes du budget recherché pouvant recevoir l'opération en cours de rattachement. */
  readonly lignesRattachables = computed<LigneBudget[]>(() => {
    const budget = this.budgetRecherche();
    const operationId = this.rattachementOuvertId();
    const operation = operationId ? this.operationService.getById(operationId) : undefined;
    if (!budget || !operation) {
      return [];
    }
    return this.budgetService.lignesRattachables(budget.id, operation.type);
  });

  readonly statutsOperation = STATUTS_OPERATION;
  readonly libelleType = libelleTypeOperation;
  readonly libelleStatut = libelleStatutOperation;
  readonly libelleMoyenPaiement = libelleMoyenPaiement;
  readonly libelleMois = libelleMois;
  readonly montantSigne = montantSigne;

  /** Budget et ligne auxquels l'opération est rattachée, s'il y en a. */
  rattachementDe(operation: Operation): { budget: Budget; ligne: LigneBudget } | undefined {
    return this.budgetService.rattachementOperation(operation.id);
  }

  ouvrirRattachement(operation: Operation): void {
    this.rattachementOuvertId.set(operation.id);
    this.moisRecherche.set(operation.date.slice(0, 7));
    this.ligneChoisieId.set('');
    this.erreurRattachement.set(null);
  }

  fermerRattachement(): void {
    this.rattachementOuvertId.set(null);
  }

  changerMoisRecherche(event: Event): void {
    this.moisRecherche.set((event.target as HTMLInputElement).value);
    this.ligneChoisieId.set('');
    this.erreurRattachement.set(null);
  }

  choisirLigne(event: Event): void {
    this.ligneChoisieId.set((event.target as HTMLSelectElement).value);
    this.erreurRattachement.set(null);
  }

  rattacher(operation: Operation): void {
    const budget = this.budgetRecherche();
    const ligneId = this.ligneChoisieId();
    if (!budget || !ligneId) {
      return;
    }
    try {
      this.budgetService.rattacherOperation(budget.id, ligneId, operation.id);
      this.fermerRattachement();
    } catch (erreur) {
      this.erreurRattachement.set(
        erreur instanceof Error ? erreur.message : 'Le rattachement a échoué.',
      );
    }
  }

  detacher(operation: Operation): void {
    this.budgetService.detacherOperation(operation.id);
  }

  badgeClasses(type: TypeOperation): string {
    return BADGE_CLASSES[type];
  }

  statutBadgeClasses(statut: StatutOperation): string {
    return STATUT_BADGE_CLASSES[statut];
  }

  changerStatut(operation: Operation, event: Event): void {
    const statut = (event.target as HTMLSelectElement).value as StatutOperation;
    this.operationService.changerStatut(operation.id, statut);
  }

  demanderSuppression(id: string): void {
    this.confirmationSuppressionId.set(id);
  }

  annulerSuppression(): void {
    this.confirmationSuppressionId.set(null);
  }

  confirmerSuppression(operation: Operation): void {
    this.operationService.remove(operation.id);
    this.confirmationSuppressionId.set(null);
  }
}
