import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CompteService } from '../../comptes/services/compte.service';
import { Abonnement, AbonnementCreation, AbonnementModification } from '../models/abonnement.model';

const STORAGE_KEY = 'comptes-app.abonnements';

function loadAbonnements(): Abonnement[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Abonnement[]) : [];
  } catch {
    return [];
  }
}

function validerAbonnement(input: AbonnementCreation): void {
  if (!input.libelle.trim()) {
    throw new Error("Le libellé de l'abonnement est requis.");
  }
  if (input.montant <= 0) {
    throw new Error("Le montant d'un abonnement doit être supérieur à zéro.");
  }
  if (
    !Number.isInteger(input.jourPrelevement) ||
    input.jourPrelevement < 1 ||
    input.jourPrelevement > 31
  ) {
    throw new Error('Le jour de prélèvement doit être compris entre 1 et 31.');
  }
}

@Injectable({ providedIn: 'root' })
export class AbonnementService {
  private readonly compteService = inject(CompteService);
  private readonly abonnementsSignal = signal<Abonnement[]>(loadAbonnements());

  readonly abonnements = this.abonnementsSignal.asReadonly();

  /** Abonnements ajoutés automatiquement aux nouveaux budgets de leur compte. */
  readonly actifs = computed(() => this.abonnementsSignal().filter((a) => a.actif));

  /** Abonnements actifs d'un compte, à intégrer à un nouveau budget de ce compte. */
  actifsPourCompte(compteId: string): Abonnement[] {
    return this.actifs().filter((abonnement) => abonnement.compteId === compteId);
  }

  constructor() {
    effect(() => {
      const abonnements = this.abonnementsSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(abonnements));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Abonnement | undefined {
    return this.abonnementsSignal().find((abonnement) => abonnement.id === id);
  }

  create(input: AbonnementCreation): Abonnement {
    this.validerCompte(input.compteId);
    validerAbonnement(input);
    const abonnement: Abonnement = { id: crypto.randomUUID(), ...input };
    this.abonnementsSignal.update((abonnements) => [...abonnements, abonnement]);
    return abonnement;
  }

  update(id: string, changes: AbonnementModification): Abonnement {
    const existant = this.getById(id);
    if (!existant) {
      throw new Error("L'abonnement à modifier est introuvable.");
    }
    const modifie: Abonnement = { ...existant, ...changes };
    this.validerCompte(modifie.compteId);
    validerAbonnement(modifie);
    this.abonnementsSignal.update((abonnements) =>
      abonnements.map((abonnement) => (abonnement.id === id ? modifie : abonnement)),
    );
    return modifie;
  }

  /** Active ou désactive l'abonnement sans toucher aux budgets déjà créés. */
  basculerActif(id: string): void {
    this.abonnementsSignal.update((abonnements) =>
      abonnements.map((abonnement) =>
        abonnement.id === id ? { ...abonnement, actif: !abonnement.actif } : abonnement,
      ),
    );
  }

  remove(id: string): void {
    this.abonnementsSignal.update((abonnements) =>
      abonnements.filter((abonnement) => abonnement.id !== id),
    );
  }

  private validerCompte(compteId: string): void {
    const compte = this.compteService.getById(compteId);
    if (!compte) {
      throw new Error("Le compte de l'abonnement est introuvable.");
    }
    if (compte.type !== 'courant' && compte.type !== 'joint') {
      throw new Error('Un abonnement ne peut être rattaché qu’à un compte courant ou joint.');
    }
  }
}
