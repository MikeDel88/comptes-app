import { Injectable, effect, inject, signal } from '@angular/core';
import { AbonnementService } from '../../abonnements/services/abonnement.service';
import { datePrelevement } from '../../abonnements/models/abonnement.model';
import { CompteService } from '../../comptes/services/compte.service';
import { EnveloppeService } from '../../enveloppes/services/enveloppe.service';
import {
  MoyenPaiement,
  StatutOperation,
  TypeOperation,
  montantSigne,
} from '../../operations/models/operation.model';
import { OperationService } from '../../operations/services/operation.service';
import { VirementService } from '../../virements/services/virement.service';
import { Budget, BudgetCreation, LigneBudget, LigneBudgetCreation } from '../models/budget.model';

const STORAGE_KEY = 'comptes-app.budgets';

function loadBudgets(): Budget[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Budget[]) : [];
  } catch {
    return [];
  }
}

@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly compteService = inject(CompteService);
  private readonly abonnementService = inject(AbonnementService);
  private readonly enveloppeService = inject(EnveloppeService);
  private readonly virementService = inject(VirementService);
  private readonly operationService = inject(OperationService);
  private readonly budgetsSignal = signal<Budget[]>(loadBudgets());

  readonly budgets = this.budgetsSignal.asReadonly();

  constructor() {
    effect(() => {
      const budgets = this.budgetsSignal();
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(budgets));
      } catch {
        // Stockage indisponible (mode privé, environnement de test, etc.)
      }
    });
  }

  getById(id: string): Budget | undefined {
    return this.budgetsSignal().find((budget) => budget.id === id);
  }

  getByCompteEtMois(compteId: string, mois: string): Budget | undefined {
    return this.budgetsSignal().find(
      (budget) => budget.compteId === compteId && budget.mois === mois,
    );
  }

  /** Crée le budget d'un mois pour un compte courant ou joint (un seul budget par compte et par mois). */
  create(input: BudgetCreation): Budget {
    const compte = this.compteService.getById(input.compteId);
    if (!compte) {
      throw new Error('Le compte du budget est introuvable.');
    }
    if (compte.type !== 'courant' && compte.type !== 'joint') {
      throw new Error('Un budget ne peut être créé que pour un compte courant ou joint.');
    }
    if (!/^\d{4}-\d{2}$/.test(input.mois)) {
      throw new Error('Le mois du budget doit être au format yyyy-MM.');
    }
    if (this.getByCompteEtMois(input.compteId, input.mois)) {
      throw new Error('Un budget existe déjà pour ce compte et ce mois.');
    }

    // Les abonnements actifs du compte sont ajoutés d'office : dépense si débit, revenu si crédit.
    const lignesAbonnements: LigneBudget[] = this.abonnementService
      .actifsPourCompte(input.compteId)
      .map((abonnement) => ({
        id: crypto.randomUUID(),
        type: abonnement.sens === 'debit' ? ('depense' as const) : ('revenu' as const),
        libelle: abonnement.libelle,
        montant: abonnement.montant,
        date: datePrelevement(input.mois, abonnement.jourPrelevement),
        pointee: false,
      }));

    // Les enveloppes actives du compte sont ajoutées d'office en dépense, sans date.
    const lignesEnveloppes: LigneBudget[] = this.enveloppeService
      .activesPourCompte(input.compteId)
      .map((enveloppe) => ({
        id: crypto.randomUUID(),
        type: 'depense' as const,
        libelle: enveloppe.libelle,
        montant: enveloppe.montant,
        pointee: false,
      }));

    const budget: Budget = {
      id: crypto.randomUUID(),
      compteId: input.compteId,
      mois: input.mois,
      lignes: [...lignesAbonnements, ...lignesEnveloppes],
    };
    this.budgetsSignal.update((budgets) => [...budgets, budget]);
    return budget;
  }

  remove(id: string): void {
    this.budgetsSignal.update((budgets) => budgets.filter((budget) => budget.id !== id));
  }

  ajouterLigne(budgetId: string, input: LigneBudgetCreation): LigneBudget {
    if (input.montant <= 0) {
      throw new Error('Le montant d’une ligne de budget doit être supérieur à zéro.');
    }
    if (input.compteDestinationId) {
      const budget = this.getById(budgetId);
      if (input.type !== 'depense') {
        throw new Error('Seule une dépense peut être un virement programmé.');
      }
      if (!this.compteService.getById(input.compteDestinationId)) {
        throw new Error('Le compte destinataire du virement programmé est introuvable.');
      }
      if (budget && input.compteDestinationId === budget.compteId) {
        throw new Error('Le compte destinataire doit être différent du compte budgété.');
      }
    }
    const ligne: LigneBudget = {
      id: crypto.randomUUID(),
      type: input.type,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
      pointee: false,
      compteDestinationId: input.compteDestinationId,
    };
    this.majBudget(budgetId, (budget) => ({ ...budget, lignes: [...budget.lignes, ligne] }));
    return ligne;
  }

  /**
   * Crée sur le compte budgété l'opération bancaire correspondant à une ligne datée
   * (dépôt pour un revenu, retrait pour une dépense). Refusé pour les lignes issues
   * d'une enveloppe (sans date) et les virements programmés, qui ont leur propre mécanisme.
   */
  creerOperationPourLigne(
    budgetId: string,
    ligneId: string,
    input: {
      libelle: string;
      date: string;
      montant: number;
      statut: StatutOperation;
      moyenPaiement: MoyenPaiement;
    },
  ): void {
    const budget = this.getById(budgetId);
    const ligne = budget?.lignes.find((l) => l.id === ligneId);
    if (!budget || !ligne) {
      throw new Error('La ligne de budget est introuvable.');
    }
    if (!ligne.date) {
      throw new Error('Une ligne issue d’une enveloppe ne peut pas générer d’opération.');
    }
    if (ligne.compteDestinationId) {
      throw new Error('Un virement programmé crée ses opérations lors de son pointage.');
    }
    if (ligne.operationId) {
      throw new Error('Une opération a déjà été créée pour cette ligne.');
    }
    if (input.montant <= 0) {
      throw new Error('Le montant de l’opération doit être supérieur à zéro.');
    }
    if (!input.libelle.trim()) {
      throw new Error('Le libellé de l’opération est requis.');
    }

    const operation = this.operationService.create({
      compteId: budget.compteId,
      type: ligne.type === 'revenu' ? 'depot' : 'retrait',
      statut: input.statut,
      moyenPaiement: input.moyenPaiement,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    });

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) => (l.id === ligneId ? { ...l, operationId: operation.id } : l)),
    }));
  }

  /**
   * Crée une opération de dépense qui consomme une ligne d'enveloppe (sans date).
   * Contrairement aux lignes datées, plusieurs opérations peuvent être créées pour la même ligne.
   */
  creerOperationPourEnveloppe(
    budgetId: string,
    ligneId: string,
    input: {
      libelle: string;
      date: string;
      montant: number;
      statut: StatutOperation;
      moyenPaiement: MoyenPaiement;
    },
  ): void {
    const budget = this.getById(budgetId);
    const ligne = budget?.lignes.find((l) => l.id === ligneId);
    if (!budget || !ligne) {
      throw new Error('La ligne de budget est introuvable.');
    }
    if (ligne.date || ligne.compteDestinationId) {
      throw new Error('Cette ligne n’est pas une enveloppe.');
    }
    if (!input.date) {
      throw new Error('La date de l’opération est requise.');
    }
    if (input.montant <= 0) {
      throw new Error('Le montant de l’opération doit être supérieur à zéro.');
    }
    if (!input.libelle.trim()) {
      throw new Error('Le libellé de l’opération est requis.');
    }

    const operation = this.operationService.create({
      compteId: budget.compteId,
      type: 'retrait',
      statut: input.statut,
      moyenPaiement: input.moyenPaiement,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    });

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) =>
        l.id === ligneId ? { ...l, operationIds: [...(l.operationIds ?? []), operation.id] } : l,
      ),
    }));
  }

  /**
   * Effectue un virement depuis le compte budgété qui consomme une ligne d'enveloppe.
   * L'opération de débit du virement est comptée dans la consommation de l'enveloppe.
   */
  creerVirementPourEnveloppe(
    budgetId: string,
    ligneId: string,
    input: { libelle: string; date: string; montant: number; compteDestinationId: string },
  ): void {
    const budget = this.getById(budgetId);
    const ligne = budget?.lignes.find((l) => l.id === ligneId);
    if (!budget || !ligne) {
      throw new Error('La ligne de budget est introuvable.');
    }
    if (ligne.date || ligne.compteDestinationId) {
      throw new Error('Cette ligne n’est pas une enveloppe.');
    }
    if (!input.date) {
      throw new Error('La date du virement est requise.');
    }
    if (!input.libelle.trim()) {
      throw new Error('Le libellé du virement est requis.');
    }
    if (!this.compteService.getById(input.compteDestinationId)) {
      throw new Error('Le compte destinataire du virement est introuvable.');
    }

    const virement = this.virementService.create({
      compteSourceId: budget.compteId,
      compteDestinationId: input.compteDestinationId,
      libelle: input.libelle,
      montant: input.montant,
      date: input.date,
    });

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) =>
        l.id === ligneId
          ? { ...l, operationIds: [...(l.operationIds ?? []), virement.operationDebitId] }
          : l,
      ),
    }));
  }

  /** Montant réel de l'opération créée pour une ligne datée, si elle existe encore. */
  montantOperationLigne(ligne: LigneBudget): number | undefined {
    return ligne.operationId
      ? this.operationService.getById(ligne.operationId)?.montant
      : undefined;
  }

  /**
   * Montant déjà dépensé sur une ligne d'enveloppe : somme de ses opérations
   * existantes, les retraits en plus et les dépôts (remboursements) en moins.
   */
  consommationEnveloppe(ligne: LigneBudget): number {
    return (ligne.operationIds ?? []).reduce((somme, operationId) => {
      const operation = this.operationService.getById(operationId);
      return operation ? somme - montantSigne(operation) : somme;
    }, 0);
  }

  /** Lignes d'un budget pouvant générer une opération : datées, sans virement ni opération déjà créée. */
  lignesSansOperation(budgetId: string): LigneBudget[] {
    return (this.getById(budgetId)?.lignes ?? []).filter(
      (ligne) => ligne.date && !ligne.compteDestinationId && !ligne.operationId,
    );
  }

  /** Budget et ligne auxquels une opération existante est rattachée, s'il y en a. */
  rattachementOperation(
    operationId: string,
  ): { budget: Budget; ligne: LigneBudget } | undefined {
    for (const budget of this.budgetsSignal()) {
      const ligne = budget.lignes.find(
        (l) => l.operationId === operationId || l.operationIds?.includes(operationId),
      );
      if (ligne) {
        return { budget, ligne };
      }
    }
    return undefined;
  }

  /**
   * Lignes d'un budget pouvant recevoir une opération existante du sens donné :
   * les enveloppes quel que soit le sens (un dépôt y est un remboursement) et les
   * lignes datées du même sens sans opération déjà créée. Les virements programmés
   * sont exclus.
   */
  lignesRattachables(budgetId: string, type: TypeOperation): LigneBudget[] {
    const typeLigne = type === 'depot' ? 'revenu' : 'depense';
    return (this.getById(budgetId)?.lignes ?? []).filter(
      (ligne) =>
        !ligne.compteDestinationId &&
        (ligne.date ? ligne.type === typeLigne && !ligne.operationId : true),
    );
  }

  /** Rattache une opération existante à une ligne du budget (sans créer d'opération). */
  rattacherOperation(budgetId: string, ligneId: string, operationId: string): void {
    const budget = this.getById(budgetId);
    const ligne = budget?.lignes.find((l) => l.id === ligneId);
    if (!budget || !ligne) {
      throw new Error('La ligne de budget est introuvable.');
    }
    const operation = this.operationService.getById(operationId);
    if (!operation) {
      throw new Error('L’opération à rattacher est introuvable.');
    }
    if (operation.compteId !== budget.compteId) {
      throw new Error('L’opération n’appartient pas au compte budgété.');
    }
    if (this.rattachementOperation(operationId)) {
      throw new Error('L’opération est déjà rattachée à une ligne de budget.');
    }
    if (ligne.compteDestinationId) {
      throw new Error('Un virement programmé ne peut pas recevoir d’opération.');
    }
    // Une enveloppe (sans date) accepte les deux sens : un dépôt y est un remboursement.
    if (ligne.date) {
      const typeAttendu = ligne.type === 'revenu' ? 'depot' : 'retrait';
      if (operation.type !== typeAttendu) {
        throw new Error(
          ligne.type === 'revenu'
            ? 'Seul un dépôt peut être rattaché à un revenu.'
            : 'Seul un retrait peut être rattaché à une dépense.',
        );
      }
      if (ligne.operationId) {
        throw new Error('Une opération est déjà rattachée à cette ligne.');
      }
    }

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) =>
        l.id === ligneId
          ? l.date
            ? { ...l, operationId }
            : { ...l, operationIds: [...(l.operationIds ?? []), operationId] }
          : l,
      ),
    }));
  }

  /** Détache une opération de la ligne de budget à laquelle elle est rattachée. */
  detacherOperation(operationId: string): void {
    this.budgetsSignal.update((budgets) =>
      budgets.map((budget) => ({
        ...budget,
        lignes: budget.lignes.map((ligne) => {
          if (ligne.operationId === operationId) {
            return { ...ligne, operationId: undefined };
          }
          if (ligne.operationIds?.includes(operationId)) {
            return { ...ligne, operationIds: ligne.operationIds.filter((id) => id !== operationId) };
          }
          return ligne;
        }),
      })),
    );
  }

  /**
   * Crée en une fois les opérations de toutes les lignes éligibles du budget,
   * chacune avec sa propre date et son propre montant. Renvoie le nombre d'opérations créées.
   */
  creerToutesLesOperations(
    budgetId: string,
    input: { statut: StatutOperation; moyenPaiement: MoyenPaiement },
  ): number {
    const budget = this.getById(budgetId);
    if (!budget) {
      throw new Error('Le budget est introuvable.');
    }

    const operationIdParLigne = new Map<string, string>();
    for (const ligne of this.lignesSansOperation(budgetId)) {
      const operation = this.operationService.create({
        compteId: budget.compteId,
        type: ligne.type === 'revenu' ? 'depot' : 'retrait',
        statut: input.statut,
        moyenPaiement: input.moyenPaiement,
        libelle: ligne.libelle,
        montant: ligne.montant,
        date: ligne.date!,
      });
      operationIdParLigne.set(ligne.id, operation.id);
    }

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) =>
        operationIdParLigne.has(l.id) ? { ...l, operationId: operationIdParLigne.get(l.id) } : l,
      ),
    }));
    return operationIdParLigne.size;
  }

  /** Modifie le montant d'une ligne. Refusé pour un virement déjà exécuté (le dépointer d'abord). */
  modifierMontantLigne(budgetId: string, ligneId: string, montant: number): void {
    if (montant <= 0) {
      throw new Error('Le montant d’une ligne de budget doit être supérieur à zéro.');
    }
    const ligne = this.getById(budgetId)?.lignes.find((l) => l.id === ligneId);
    if (!ligne) {
      throw new Error('La ligne de budget à modifier est introuvable.');
    }
    if (ligne.virementId) {
      throw new Error('Dépointez le virement avant de modifier son montant.');
    }
    this.majBudget(budgetId, (budget) => ({
      ...budget,
      lignes: budget.lignes.map((l) => (l.id === ligneId ? { ...l, montant } : l)),
    }));
  }

  supprimerLigne(budgetId: string, ligneId: string): void {
    this.majBudget(budgetId, (budget) => ({
      ...budget,
      lignes: budget.lignes.filter((ligne) => ligne.id !== ligneId),
    }));
  }

  /**
   * Bascule l'état encaissé/payé d'une ligne. Pour un virement programmé,
   * le pointage exécute réellement le virement et le dépointage l'annule.
   */
  basculerPointage(budgetId: string, ligneId: string): void {
    const budget = this.getById(budgetId);
    const ligne = budget?.lignes.find((l) => l.id === ligneId);
    if (!budget || !ligne) {
      return;
    }

    let virementId = ligne.virementId;
    if (ligne.compteDestinationId) {
      if (!ligne.pointee) {
        virementId = this.virementService.create({
          compteSourceId: budget.compteId,
          compteDestinationId: ligne.compteDestinationId,
          libelle: ligne.libelle,
          montant: ligne.montant,
          date: ligne.date ?? new Date().toISOString().slice(0, 10),
        }).id;
      } else if (virementId) {
        this.virementService.remove(virementId);
        virementId = undefined;
      }
    }

    this.majBudget(budgetId, (b) => ({
      ...b,
      lignes: b.lignes.map((l) =>
        l.id === ligneId ? { ...l, pointee: !l.pointee, virementId } : l,
      ),
    }));
  }

  private majBudget(id: string, transformer: (budget: Budget) => Budget): void {
    this.budgetsSignal.update((budgets) =>
      budgets.map((budget) => (budget.id === id ? transformer(budget) : budget)),
    );
  }
}
