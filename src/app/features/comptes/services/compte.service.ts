import { Injectable, computed, effect, signal } from '@angular/core';
import { Compte, CompteCreation, CompteModification } from '../models/compte.model';

const STORAGE_KEY = 'comptes-app.comptes';

function loadComptes(): Compte[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    // Les données enregistrées avant l'ajout du type de compte n'ont pas de champ `type`.
    return (JSON.parse(raw) as Compte[]).map((compte) => ({
      ...compte,
      type: compte.type ?? 'courant',
    }));
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class CompteService {
  private readonly comptesSignal = signal<Compte[]>(loadComptes());

  readonly comptes = this.comptesSignal.asReadonly();
  readonly nombreComptes = computed(() => this.comptesSignal().length);

  constructor() {
    effect(() => {
      const comptes = this.comptesSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(comptes));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Compte | undefined {
    return this.comptesSignal().find((compte) => compte.id === id);
  }

  create(input: CompteCreation): Compte {
    const compte: Compte = {
      id: crypto.randomUUID(),
      nom: input.nom,
      type: input.type,
      solde: input.soldeInitial,
      dateCreation: new Date().toISOString(),
    };
    this.comptesSignal.update((comptes) => [...comptes, compte]);
    return compte;
  }

  update(id: string, input: CompteModification): void {
    this.comptesSignal.update((comptes) =>
      comptes.map((compte) => (compte.id === id ? { ...compte, ...input } : compte)),
    );
  }

  ajusterSolde(id: string, montant: number): void {
    this.comptesSignal.update((comptes) =>
      comptes.map((compte) =>
        compte.id === id ? { ...compte, solde: compte.solde + montant } : compte,
      ),
    );
  }

  remove(id: string): void {
    this.comptesSignal.update((comptes) => comptes.filter((compte) => compte.id !== id));
  }
}
