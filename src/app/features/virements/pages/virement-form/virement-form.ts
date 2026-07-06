import { Component, computed, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, Validators, NonNullableFormBuilder } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { VirementService } from '../../services/virement.service';

/** Date au format `yyyy-MM-dd` attendu par `<input type="date">`. */
function dateDuJour(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-virement-form',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe],
  templateUrl: './virement-form.html',
})
export class VirementForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly compteService = inject(CompteService);
  private readonly virementService = inject(VirementService);

  readonly comptes = this.compteService.comptes;

  readonly form = this.fb.group({
    compteSourceId: this.fb.control('', Validators.required),
    compteDestinationId: this.fb.control('', Validators.required),
    libelle: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    date: this.fb.control(dateDuJour(), Validators.required),
  });

  private readonly valeurs = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  readonly compteSource = computed(() => {
    const id = this.valeurs().compteSourceId;
    return id ? this.compteService.getById(id) : undefined;
  });

  readonly memesComptes = computed(() => {
    const { compteSourceId, compteDestinationId } = this.valeurs();
    return !!compteSourceId && compteSourceId === compteDestinationId;
  });

  readonly soldeInsuffisant = computed(() => {
    const source = this.compteSource();
    const montant = this.valeurs().montant ?? 0;
    return !!source && montant > 0 && source.solde < montant;
  });

  effectuer(): void {
    if (this.form.invalid || this.memesComptes()) {
      this.form.markAllAsTouched();
      return;
    }

    const { compteSourceId, compteDestinationId, libelle, montant, date } =
      this.form.getRawValue();
    this.virementService.create({ compteSourceId, compteDestinationId, libelle, montant, date });
    this.router.navigate(['/virements']);
  }
}
