import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { BudgetService } from '../../services/budget.service';

/** Mois courant au format `yyyy-MM` attendu par `<input type="month">`. */
function moisCourant(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 7);
}

@Component({
  selector: 'app-budget-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './budget-form.html',
})
export class BudgetForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly compteService = inject(CompteService);
  private readonly budgetService = inject(BudgetService);

  /** Seuls les comptes courants et joints peuvent être budgétés. */
  readonly comptesBudgetables = computed(() =>
    this.compteService.comptes().filter((c) => c.type === 'courant' || c.type === 'joint'),
  );

  readonly form = this.fb.group({
    compteId: this.fb.control('', Validators.required),
    mois: this.fb.control(moisCourant(), [
      Validators.required,
      Validators.pattern(/^\d{4}-\d{2}$/),
    ]),
  });

  private readonly valeurs = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  readonly budgetExistant = computed(() => {
    const { compteId, mois } = this.valeurs();
    return compteId && mois ? this.budgetService.getByCompteEtMois(compteId, mois) : undefined;
  });

  creer(): void {
    if (this.form.invalid || this.budgetExistant()) {
      this.form.markAllAsTouched();
      return;
    }

    const budget = this.budgetService.create(this.form.getRawValue());
    this.router.navigate(['/budgets', budget.id]);
  }
}
