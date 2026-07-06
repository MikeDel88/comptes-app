import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, Validators, NonNullableFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompteService } from '../../services/compte.service';
import { TYPES_COMPTE, TypeCompte } from '../../models/compte.model';

@Component({
  selector: 'app-compte-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './compte-form.html',
})
export class CompteForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly compteService = inject(CompteService);

  private readonly id = signal(this.route.snapshot.paramMap.get('id'));
  readonly modeEdition = computed(() => this.id() !== null);

  readonly typesCompte = TYPES_COMPTE;

  readonly form = this.fb.group({
    nom: this.fb.control('', Validators.required),
    type: this.fb.control<TypeCompte>('courant', Validators.required),
    soldeInitial: this.fb.control(0, Validators.required),
  });

  constructor() {
    const id = this.id();
    if (id) {
      const compte = this.compteService.getById(id);
      if (compte) {
        this.form.patchValue({
          nom: compte.nom,
          type: compte.type,
          soldeInitial: compte.solde,
        });
        this.form.controls.soldeInitial.disable();
      }
    }
  }

  enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { nom, type, soldeInitial } = this.form.getRawValue();
    const id = this.id();

    if (id) {
      this.compteService.update(id, { nom, type });
      this.router.navigate(['/comptes', id]);
    } else {
      const compte = this.compteService.create({ nom, type, soldeInitial });
      this.router.navigate(['/comptes', compte.id]);
    }
  }
}
