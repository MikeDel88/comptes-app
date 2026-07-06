import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LigneBudget, libelleMois } from '../../../budgets/models/budget.model';
import { libelleTypeCompte } from '../../../comptes/models/compte.model';
import { CompteService } from '../../../comptes/services/compte.service';
import {
  MOYENS_PAIEMENT,
  MoyenPaiement,
  TYPES_OPERATION,
  TypeOperation,
} from '../../../operations/models/operation.model';
import { OperationService } from '../../../operations/services/operation.service';
import { moisCourant } from '../../models/ajout-rapide.model';
import { AjoutRapideService } from '../../services/ajout-rapide.service';

@Component({
  selector: 'app-accueil',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe],
  templateUrl: './accueil.html',
})
export class Accueil {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly compteService = inject(CompteService);
  private readonly operationService = inject(OperationService);
  private readonly ajoutRapideService = inject(AjoutRapideService);

  readonly comptes = this.compteService.comptes;
  readonly libelleType = libelleTypeCompte;
  readonly typesOperation = TYPES_OPERATION;
  readonly moyensPaiement = MOYENS_PAIEMENT;
  readonly libelleMoisCourant = libelleMois(moisCourant());

  readonly form = this.fb.group({
    compteId: this.fb.control('', Validators.required),
    libelle: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    type: this.fb.control<TypeOperation>('retrait', Validators.required),
    moyenPaiement: this.fb.control<MoyenPaiement>('carte_bancaire', Validators.required),
    ligneBudgetId: this.fb.control(''),
  });

  private readonly compteIdSelectionne = toSignal(this.form.controls.compteId.valueChanges, {
    initialValue: this.form.controls.compteId.value,
  });
  private readonly ligneBudgetIdSelectionnee = toSignal(
    this.form.controls.ligneBudgetId.valueChanges,
    { initialValue: this.form.controls.ligneBudgetId.value },
  );

  /** Lignes du budget du mois en cours proposées pour le compte sélectionné. */
  readonly lignesBudget = computed(() => {
    const compteId = this.compteIdSelectionne();
    return compteId ? this.ajoutRapideService.lignesDisponibles(compteId) : [];
  });

  /** Le sens de l'opération vient de la ligne de budget lorsqu'une ligne est choisie. */
  readonly ligneChoisie = computed(() =>
    this.lignesBudget().find((ligne) => ligne.id === this.ligneBudgetIdSelectionnee()),
  );

  readonly confirmation = signal<string | null>(null);

  constructor() {
    const premierCompte = this.comptes()[0];
    if (premierCompte) {
      this.form.controls.compteId.setValue(premierCompte.id);
    }
    // La ligne de budget appartient à un compte : changer de compte la réinitialise.
    this.form.controls.compteId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.ligneBudgetId.setValue(''));
  }

  soldeTheorique(compteId: string): number {
    const compte = this.compteService.getById(compteId);
    return (compte?.solde ?? 0) + this.operationService.montantEnAttente(compteId);
  }

  libelleLigne(ligne: LigneBudget): string {
    const nature = ligne.date ? (ligne.type === 'revenu' ? 'revenu' : 'dépense') : 'enveloppe';
    return `${ligne.libelle} — ${ligne.montant.toFixed(2).replace('.', ',')} € (${nature})`;
  }

  ajouter(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { compteId, libelle, montant, type, moyenPaiement, ligneBudgetId } =
      this.form.getRawValue();
    this.ajoutRapideService.ajouter({
      compteId,
      libelle,
      montant,
      type,
      moyenPaiement,
      ligneBudgetId: ligneBudgetId || undefined,
    });

    this.confirmation.set(`Opération « ${libelle} » ajoutée (en cours, ${montant} €).`);
    this.form.patchValue({ libelle: '', montant: 0, ligneBudgetId: '' });
    this.form.controls.libelle.markAsUntouched();
    this.form.controls.montant.markAsUntouched();
  }
}
