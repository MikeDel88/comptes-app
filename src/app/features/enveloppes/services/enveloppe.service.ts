import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CompteService } from '../../comptes/services/compte.service';
import { Enveloppe, EnveloppeCreation, EnveloppeModification } from '../models/enveloppe.model';

const STORAGE_KEY = 'comptes-app.enveloppes';

function loadEnveloppes(): Enveloppe[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Enveloppe[]) : [];
  } catch {
    return [];
  }
}

function validerEnveloppe(input: EnveloppeCreation): void {
  if (!input.libelle.trim()) {
    throw new Error("Le libellé de l'enveloppe est requis.");
  }
  if (input.montant <= 0) {
    throw new Error("Le montant d'une enveloppe doit être supérieur à zéro.");
  }
}

@Injectable({ providedIn: 'root' })
export class EnveloppeService {
  private readonly compteService = inject(CompteService);
  private readonly enveloppesSignal = signal<Enveloppe[]>(loadEnveloppes());

  readonly enveloppes = this.enveloppesSignal.asReadonly();

  /** Enveloppes ajoutées automatiquement aux nouveaux budgets de leur compte. */
  readonly actives = computed(() => this.enveloppesSignal().filter((e) => e.actif));

  /** Enveloppes actives d'un compte, à intégrer à un nouveau budget de ce compte. */
  activesPourCompte(compteId: string): Enveloppe[] {
    return this.actives().filter((enveloppe) => enveloppe.compteId === compteId);
  }

  constructor() {
    effect(() => {
      const enveloppes = this.enveloppesSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(enveloppes));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Enveloppe | undefined {
    return this.enveloppesSignal().find((enveloppe) => enveloppe.id === id);
  }

  create(input: EnveloppeCreation): Enveloppe {
    this.validerCompte(input.compteId);
    validerEnveloppe(input);
    const enveloppe: Enveloppe = { id: crypto.randomUUID(), ...input };
    this.enveloppesSignal.update((enveloppes) => [...enveloppes, enveloppe]);
    return enveloppe;
  }

  update(id: string, changes: EnveloppeModification): Enveloppe {
    const existante = this.getById(id);
    if (!existante) {
      throw new Error("L'enveloppe à modifier est introuvable.");
    }
    const modifiee: Enveloppe = { ...existante, ...changes };
    this.validerCompte(modifiee.compteId);
    validerEnveloppe(modifiee);
    this.enveloppesSignal.update((enveloppes) =>
      enveloppes.map((enveloppe) => (enveloppe.id === id ? modifiee : enveloppe)),
    );
    return modifiee;
  }

  /** Active ou désactive l'enveloppe sans toucher aux budgets déjà créés. */
  basculerActif(id: string): void {
    this.enveloppesSignal.update((enveloppes) =>
      enveloppes.map((enveloppe) =>
        enveloppe.id === id ? { ...enveloppe, actif: !enveloppe.actif } : enveloppe,
      ),
    );
  }

  remove(id: string): void {
    this.enveloppesSignal.update((enveloppes) =>
      enveloppes.filter((enveloppe) => enveloppe.id !== id),
    );
  }

  private validerCompte(compteId: string): void {
    const compte = this.compteService.getById(compteId);
    if (!compte) {
      throw new Error("Le compte de l'enveloppe est introuvable.");
    }
    if (compte.type !== 'courant' && compte.type !== 'joint') {
      throw new Error('Une enveloppe ne peut être rattachée qu’à un compte courant ou joint.');
    }
  }
}
