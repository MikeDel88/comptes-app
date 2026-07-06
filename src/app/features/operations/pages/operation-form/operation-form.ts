import { Component, computed, inject, signal } from '@angular/core';
import { ReactiveFormsModule, Validators, NonNullableFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { OperationService } from '../../services/operation.service';
import {
  MOYENS_PAIEMENT,
  MoyenPaiement,
  STATUTS_OPERATION,
  StatutOperation,
  TYPES_OPERATION,
  TypeOperation,
} from '../../models/operation.model';

/** Date au format `yyyy-MM-dd` attendu par `<input type="date">`. */
function dateDuJour(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-operation-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './operation-form.html',
})
export class OperationForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly compteService = inject(CompteService);
  private readonly operationService = inject(OperationService);

  readonly compteId = this.route.snapshot.paramMap.get('compteId')!;
  private readonly operationId = signal(this.route.snapshot.paramMap.get('operationId'));
  readonly modeEdition = computed(() => this.operationId() !== null);

  readonly compte = computed(() => this.compteService.getById(this.compteId));

  readonly typesOperation = TYPES_OPERATION;
  readonly statutsOperation = STATUTS_OPERATION;
  readonly moyensPaiement = MOYENS_PAIEMENT;

  readonly form = this.fb.group({
    libelle: this.fb.control('', Validators.required),
    type: this.fb.control<TypeOperation>('depot', Validators.required),
    statut: this.fb.control<StatutOperation>('realise', Validators.required),
    moyenPaiement: this.fb.control<MoyenPaiement>('carte_bancaire', Validators.required),
    montant: this.fb.control(0, [Validators.required, Validators.min(0.01)]),
    date: this.fb.control(dateDuJour(), Validators.required),
  });

  constructor() {
    const operationId = this.operationId();
    if (operationId) {
      const operation = this.operationService.getById(operationId);
      if (operation) {
        this.form.patchValue({
          libelle: operation.libelle,
          type: operation.type,
          statut: operation.statut,
          moyenPaiement: operation.moyenPaiement,
          montant: operation.montant,
          date: operation.date.slice(0, 10),
        });
      }
    }
  }

  enregistrer(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { libelle, type, statut, moyenPaiement, montant, date } = this.form.getRawValue();
    const operationId = this.operationId();

    if (operationId) {
      this.operationService.update(operationId, {
        libelle,
        type,
        statut,
        moyenPaiement,
        montant,
        date,
      });
    } else {
      this.operationService.create({
        compteId: this.compteId,
        libelle,
        type,
        statut,
        moyenPaiement,
        montant,
        date,
      });
    }
    this.router.navigate(['/comptes', this.compteId, 'operations']);
  }
}
