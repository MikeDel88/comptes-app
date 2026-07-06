import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { EnveloppeService } from '../../services/enveloppe.service';

@Component({
  selector: 'app-enveloppe-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './enveloppe-form.html',
})
export class EnveloppeForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly enveloppeService = inject(EnveloppeService);
  private readonly compteService = inject(CompteService);

  private readonly id = signal(this.route.snapshot.paramMap.get('id'));
  readonly modeEdition = computed(() => this.id() !== null);

  /** Une enveloppe est rattachée à un compte courant ou joint. */
  readonly comptesEligibles = computed(() =>
    this.compteService.comptes().filter((c) => c.type === 'courant' || c.type === 'joint'),
  );

  readonly form = this.fb.group({
    compteId: this.fb.control('', Validators.required),
    libelle: this.fb.control('', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    actif: this.fb.control(true),
  });

  constructor() {
    const id = this.id();
    if (id) {
      const enveloppe = this.enveloppeService.getById(id);
      if (enveloppe) {
        this.form.patchValue({
          compteId: enveloppe.compteId,
          libelle: enveloppe.libelle,
          montant: enveloppe.montant,
          actif: enveloppe.actif,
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
      this.enveloppeService.update(id, valeurs);
    } else {
      this.enveloppeService.create(valeurs);
    }
    this.router.navigate(['/enveloppes']);
  }
}
