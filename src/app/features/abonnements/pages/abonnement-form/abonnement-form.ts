import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { AbonnementService } from '../../services/abonnement.service';
import { SENS_ABONNEMENT, SensAbonnement } from '../../models/abonnement.model';

@Component({
  selector: 'app-abonnement-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './abonnement-form.html',
})
export class AbonnementForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly abonnementService = inject(AbonnementService);
  private readonly compteService = inject(CompteService);

  private readonly id = signal(this.route.snapshot.paramMap.get('id'));
  readonly modeEdition = computed(() => this.id() !== null);

  readonly sensAbonnement = SENS_ABONNEMENT;

  /** Un abonnement est prélevé sur un compte courant ou joint. */
  readonly comptesEligibles = computed(() =>
    this.compteService.comptes().filter((c) => c.type === 'courant' || c.type === 'joint'),
  );

  readonly form = this.fb.group({
    compteId: this.fb.control('', Validators.required),
    libelle: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    jourPrelevement: this.fb.control(1, [
      Validators.required,
      Validators.min(1),
      Validators.max(31),
      Validators.pattern(/^\d+$/),
    ]),
    sens: this.fb.control<SensAbonnement>('debit', Validators.required),
    actif: this.fb.control(true),
  });

  constructor() {
    const id = this.id();
    if (id) {
      const abonnement = this.abonnementService.getById(id);
      if (abonnement) {
        this.form.patchValue({
          compteId: abonnement.compteId,
          libelle: abonnement.libelle,
          montant: abonnement.montant,
          jourPrelevement: abonnement.jourPrelevement,
          sens: abonnement.sens,
          actif: abonnement.actif,
        });
      }
    }
  }

  enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valeurs = this.form.getRawValue();
    const id = this.id();

    if (id) {
      this.abonnementService.update(id, valeurs);
    } else {
      this.abonnementService.create(valeurs);
    }
    this.router.navigate(['/abonnements']);
  }
}
