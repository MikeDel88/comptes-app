import { Injectable, effect, inject, signal } from '@angular/core';
import { CompteService } from '../../comptes/services/compte.service';
import {
  Operation,
  OperationCreation,
  OperationModification,
  StatutOperation,
  impactSurSolde,
  montantSigne,
} from '../models/operation.model';

const STORAGE_KEY = 'comptes-app.operations';

function loadOperations(): Operation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    // Les données enregistrées avant l'ajout du statut n'ont pas de champ `statut` :
    // elles impactaient déjà le solde, donc elles sont considérées comme réalisées.
    // De même, le moyen de paiement n'existait pas : « autre » par défaut.
    return (JSON.parse(raw) as Operation[]).map((operation) => ({
      ...operation,
      statut: operation.statut ?? 'realise',
      moyenPaiement: operation.moyenPaiement ?? 'autre',
    }));
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class OperationService {
  private readonly compteService = inject(CompteService);
  private readonly operationsSignal = signal<Operation[]>(loadOperations());

  readonly operations = this.operationsSignal.asReadonly();

  constructor() {
    effect(() => {
      const operations = this.operationsSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(operations));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Operation | undefined {
    return this.operationsSignal().find((operation) => operation.id === id);
  }

  getByCompte(compteId: string): Operation[] {
    return this.operationsSignal()
      .filter((operation) => operation.compteId === compteId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  /** Opérations en attente (en cours ou non réalisées) d'un compte. */
  getEnAttente(compteId: string): Operation[] {
    return this.operationsSignal().filter(
      (operation) => operation.compteId === compteId && operation.statut !== 'realise',
    );
  }

  /** Impact sur le solde des opérations en attente, si elles étaient toutes réalisées. */
  montantEnAttente(compteId: string): number {
    return this.getEnAttente(compteId).reduce(
      (total, operation) => total + montantSigne(operation),
      0,
    );
  }

  create(input: OperationCreation): Operation {
    const operation: Operation = {
      id: crypto.randomUUID(),
      compteId: input.compteId,
      type: input.type,
      statut: input.statut,
      moyenPaiement: input.moyenPaiement,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    };
    this.operationsSignal.update((operations) => [...operations, operation]);
    this.compteService.ajusterSolde(operation.compteId, impactSurSolde(operation));
    return operation;
  }

  update(id: string, input: OperationModification): void {
    const existante = this.getById(id);
    if (!existante) {
      return;
    }
    this.operationsSignal.update((operations) =>
      operations.map((operation) => (operation.id === id ? { ...operation, ...input } : operation)),
    );
    this.compteService.ajusterSolde(
      existante.compteId,
      impactSurSolde(input) - impactSurSolde(existante),
    );
  }

  /** Change uniquement le statut d'une opération, en ajustant le solde du compte. */
  changerStatut(id: string, statut: StatutOperation): void {
    const existante = this.getById(id);
    if (!existante || existante.statut === statut) {
      return;
    }
    this.operationsSignal.update((operations) =>
      operations.map((operation) => (operation.id === id ? { ...operation, statut } : operation)),
    );
    this.compteService.ajusterSolde(
      existante.compteId,
      impactSurSolde({ ...existante, statut }) - impactSurSolde(existante),
    );
  }

  remove(id: string): void {
    const existante = this.getById(id);
    if (!existante) {
      return;
    }
    this.operationsSignal.update((operations) =>
      operations.filter((operation) => operation.id !== id),
    );
    this.compteService.ajusterSolde(existante.compteId, -impactSurSolde(existante));
  }

  /** Supprime les opérations d'un compte sans toucher au solde (compte en cours de suppression). */
  removeByCompte(compteId: string): void {
    this.operationsSignal.update((operations) =>
      operations.filter((operation) => operation.compteId !== compteId),
    );
  }
}
