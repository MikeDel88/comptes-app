import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CompteService } from '../../../comptes/services/compte.service';
import {
  MOYENS_PAIEMENT,
  MoyenPaiement,
  STATUTS_OPERATION,
  StatutOperation,
} from '../../../operations/models/operation.model';
import { BudgetService } from '../../services/budget.service';
import {
  LigneBudget,
  TYPES_LIGNE_BUDGET,
  TypeLigneBudget,
  libelleMois,
  syntheseBudget,
} from '../../models/budget.model';

function trierParDate(lignes: LigneBudget[]): LigneBudget[] {
  // Les lignes sans date (enveloppes) sont regroupées en fin de liste.
  return [...lignes].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));
}

@Component({
  selector: 'app-budget-detail',
  imports: [RouterLink, ReactiveFormsModule, DatePipe, DecimalPipe],
  templateUrl: './budget-detail.html',
})
export class BudgetDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly compteService = inject(CompteService);
  private readonly budgetService = inject(BudgetService);

  private readonly id = toSignal(this.route.paramMap.pipe(map((params) => params.get('id')!)), {
    requireSync: true,
  });

  readonly budget = computed(() => this.budgetService.getById(this.id()));
  readonly compte = computed(() => {
    const budget = this.budget();
    return budget ? this.compteService.getById(budget.compteId) : undefined;
  });
  readonly titreMois = computed(() => {
    const budget = this.budget();
    return budget ? libelleMois(budget.mois) : '';
  });

  readonly revenus = computed(() =>
    trierParDate((this.budget()?.lignes ?? []).filter((l) => l.type === 'revenu')),
  );
  readonly depenses = computed(() =>
    trierParDate((this.budget()?.lignes ?? []).filter((l) => l.type === 'depense')),
  );
  readonly synthese = computed(() => {
    const budget = this.budget();
    return budget ? syntheseBudget(budget) : undefined;
  });

  readonly typesLigne = TYPES_LIGNE_BUDGET;

  readonly ligneForm = this.fb.group({
    type: this.fb.control<TypeLigneBudget>('depense', Validators.required),
    libelle: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    date: this.fb.control('', Validators.required),
    compteDestinationId: this.fb.control(''),
  });

  readonly typeLigne = toSignal(this.ligneForm.controls.type.valueChanges, {
    initialValue: this.ligneForm.controls.type.value,
  });

  /** Comptes pouvant recevoir un virement programmé depuis le compte budgété. */
  readonly comptesDestination = computed(() =>
    this.compteService.comptes().filter((c) => c.id !== this.budget()?.compteId),
  );

  constructor() {
    // Pré-remplit la date d'une nouvelle ligne au premier jour du mois budgété.
    const budget = this.budget();
    if (budget) {
      this.ligneForm.controls.date.setValue(`${budget.mois}-01`);
    }
  }

  ajouterLigne(): void {
    const budget = this.budget();
    if (!budget || this.ligneForm.invalid) {
      this.ligneForm.markAllAsTouched();
      return;
    }

    const valeurs = this.ligneForm.getRawValue();
    this.budgetService.ajouterLigne(budget.id, {
      ...valeurs,
      compteDestinationId:
        valeurs.type === 'depense' && valeurs.compteDestinationId
          ? valeurs.compteDestinationId
          : undefined,
    });
    this.ligneForm.reset({
      type: valeurs.type,
      libelle: '',
      montant: 0,
      date: `${budget.mois}-01`,
      compteDestinationId: '',
    });
  }

  nomCompte(compteId: string): string {
    return this.compteService.getById(compteId)?.nom ?? 'Compte supprimé';
  }

  readonly statutsOperation = STATUTS_OPERATION;
  readonly moyensPaiement = MOYENS_PAIEMENT;

  /** Lignes pouvant encore générer une opération (datées, sans virement ni opération). */
  readonly nbLignesSansOperation = computed(
    () =>
      (this.budget()?.lignes ?? []).filter(
        (l) => l.date && !l.compteDestinationId && !l.operationId,
      ).length,
  );

  readonly operationsLotForm = this.fb.group({
    statut: this.fb.control<StatutOperation>('en_cours', Validators.required),
    moyenPaiement: this.fb.control<MoyenPaiement>('prelevement', Validators.required),
  });

  creerToutesLesOperations(): void {
    this.budgetService.creerToutesLesOperations(this.id(), this.operationsLotForm.getRawValue());
  }

  /** Ligne pour laquelle le formulaire de création d'opération est ouvert. */
  readonly ligneOperationId = signal<string | null>(null);
  readonly operationForm = this.fb.group({
    libelle: this.fb.control('', Validators.required),
    date: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    statut: this.fb.control<StatutOperation>('en_cours', Validators.required),
    moyenPaiement: this.fb.control<MoyenPaiement>('carte_bancaire', Validators.required),
    compteDestinationId: this.fb.control(''),
  });

  /** Compte destinataire choisi dans le formulaire d'opération (enveloppe → virement). */
  readonly operationVersCompte = toSignal(
    this.operationForm.controls.compteDestinationId.valueChanges,
    { initialValue: '' },
  );

  demarrerOperation(ligne: LigneBudget): void {
    // Enveloppe : date du jour (si dans le mois budgété) et montant libre, car
    // chaque opération est une dépense partielle de l'enveloppe.
    const mois = this.budget()?.mois ?? '';
    const aujourdHui = new Date().toISOString().slice(0, 10);
    this.operationForm.reset({
      libelle: ligne.libelle,
      date: ligne.date ?? (aujourdHui.startsWith(mois) ? aujourdHui : `${mois}-01`),
      montant: ligne.date ? ligne.montant : 0,
      statut: 'en_cours',
      moyenPaiement: 'carte_bancaire',
      compteDestinationId: '',
    });
    this.ligneOperationId.set(ligne.id);
  }

  annulerOperation(): void {
    this.ligneOperationId.set(null);
  }

  creerOperation(ligne: LigneBudget): void {
    if (this.operationForm.invalid) {
      this.operationForm.markAllAsTouched();
      return;
    }
    const valeurs = this.operationForm.getRawValue();
    if (ligne.date) {
      this.budgetService.creerOperationPourLigne(this.id(), ligne.id, valeurs);
    } else if (valeurs.compteDestinationId) {
      this.budgetService.creerVirementPourEnveloppe(this.id(), ligne.id, {
        libelle: valeurs.libelle,
        date: valeurs.date,
        montant: valeurs.montant,
        compteDestinationId: valeurs.compteDestinationId,
      });
    } else {
      this.budgetService.creerOperationPourEnveloppe(this.id(), ligne.id, valeurs);
    }
    this.ligneOperationId.set(null);
  }

  /**
   * Écart entre le montant réel de l'opération liée et le montant budgété de la ligne
   * (positif : l'opération est plus élevée que prévu). Absent sans opération ou si égaux.
   */
  ecartOperation(ligne: LigneBudget): number | undefined {
    const montant = this.budgetService.montantOperationLigne(ligne);
    if (montant === undefined) {
      return undefined;
    }
    const ecart = montant - ligne.montant;
    return Math.abs(ecart) < 0.005 ? undefined : ecart;
  }

  consommationEnveloppe(ligne: LigneBudget): number {
    return this.budgetService.consommationEnveloppe(ligne);
  }

  /**
   * Écart d'une enveloppe entre la consommation et le montant budgété
   * (positif : dépassement). Absent sans opération ou si égaux.
   */
  ecartEnveloppe(ligne: LigneBudget): number | undefined {
    if ((ligne.operationIds?.length ?? 0) === 0) {
      return undefined;
    }
    const ecart = this.consommationEnveloppe(ligne) - ligne.montant;
    return Math.abs(ecart) < 0.005 ? undefined : ecart;
  }

  valeurAbsolue(valeur: number): number {
    return Math.abs(valeur);
  }

  /** Progression de la consommation d'une enveloppe, en pourcentage (peut dépasser 100). */
  progressionEnveloppe(ligne: LigneBudget): number {
    return ligne.montant > 0 ? (this.consommationEnveloppe(ligne) / ligne.montant) * 100 : 0;
  }

  basculerPointage(ligne: LigneBudget): void {
    this.budgetService.basculerPointage(this.id(), ligne.id);
  }

  /** Ligne dont le montant est en cours d'édition. */
  readonly ligneEnEditionId = signal<string | null>(null);
  readonly montantEdition = this.fb.control(0, [Validators.required, Validators.min(0.01)]);

  demarrerEdition(ligne: LigneBudget): void {
    this.montantEdition.setValue(ligne.montant);
    this.ligneEnEditionId.set(ligne.id);
  }

  annulerEdition(): void {
    this.ligneEnEditionId.set(null);
  }

  validerEdition(ligne: LigneBudget): void {
    if (this.montantEdition.invalid) {
      this.montantEdition.markAsTouched();
      return;
    }
    this.budgetService.modifierMontantLigne(this.id(), ligne.id, this.montantEdition.getRawValue());
    this.ligneEnEditionId.set(null);
  }

  supprimerLigne(ligne: LigneBudget): void {
    this.budgetService.supprimerLigne(this.id(), ligne.id);
  }
}
