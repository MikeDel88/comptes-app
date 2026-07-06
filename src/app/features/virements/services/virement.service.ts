import { Injectable, effect, inject, signal } from '@angular/core';
import { OperationService } from '../../operations/services/operation.service';
import { Virement, VirementCreation } from '../models/virement.model';

const STORAGE_KEY = 'comptes-app.virements';

function loadVirements(): Virement[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Virement[]) : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class VirementService {
  private readonly operationService = inject(OperationService);
  private readonly virementsSignal = signal<Virement[]>(loadVirements());

  readonly virements = this.virementsSignal.asReadonly();

  constructor() {
    effect(() => {
      const virements = this.virementsSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(virements));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Virement | undefined {
    return this.virementsSignal().find((virement) => virement.id === id);
  }

  getByCompte(compteId: string): Virement[] {
    return this.virementsSignal()
      .filter(
        (virement) =>
          virement.compteSourceId === compteId || virement.compteDestinationId === compteId,
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  /**
   * Effectue le virement : débite le compte source et crédite le compte destination
   * en créant les deux opérations correspondantes dans le même appel.
   */
  create(input: VirementCreation): Virement {
    if (input.compteSourceId === input.compteDestinationId) {
      throw new Error('Le compte source et le compte destination doivent être différents.');
    }
    if (input.montant <= 0) {
      throw new Error('Le montant du virement doit être supérieur à zéro.');
    }

    const debit = this.operationService.create({
      compteId: input.compteSourceId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'virement',
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    });
    const credit = this.operationService.create({
      compteId: input.compteDestinationId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'virement',
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    });

    const virement: Virement = {
      id: crypto.randomUUID(),
      compteSourceId: input.compteSourceId,
      compteDestinationId: input.compteDestinationId,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
      operationDebitId: debit.id,
      operationCreditId: credit.id,
    };
    this.virementsSignal.update((virements) => [...virements, virement]);
    return virement;
  }

  /** Annule un virement : supprime les deux opérations, ce qui rétablit les deux soldes. */
  remove(id: string): void {
    const existant = this.getById(id);
    if (!existant) {
      return;
    }
    this.operationService.remove(existant.operationDebitId);
    this.operationService.remove(existant.operationCreditId);
    this.virementsSignal.update((virements) =>
      virements.filter((virement) => virement.id !== id),
    );
  }
}
