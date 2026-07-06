import { TestBed } from '@angular/core/testing';
import { AbonnementService } from '../../abonnements/services/abonnement.service';
import { CompteService } from '../../comptes/services/compte.service';
import { EnveloppeService } from '../../enveloppes/services/enveloppe.service';
import { OperationService } from '../../operations/services/operation.service';
import { VirementService } from '../../virements/services/virement.service';
import { syntheseBudget } from '../models/budget.model';
import { BudgetService } from './budget.service';

describe('BudgetService', () => {
  let service: BudgetService;
  let compteService: CompteService;
  let compteCourantId: string;
  let compteEpargneId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(BudgetService);
    compteService = TestBed.inject(CompteService);
    compteCourantId = compteService.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    }).id;
    compteEpargneId = compteService.create({
      nom: 'Livret A',
      type: 'epargne',
      soldeInitial: 500,
    }).id;
  });

  it('starts with no budgets', () => {
    expect(service.budgets()).toEqual([]);
  });

  it('creates a budget for a compte courant', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });

    expect(budget).toMatchObject({ compteId: compteCourantId, mois: '2026-07', lignes: [] });
    expect(service.getByCompteEtMois(compteCourantId, '2026-07')).toEqual(budget);
  });

  it('rejects a budget for a compte that is neither courant nor joint', () => {
    expect(() => service.create({ compteId: compteEpargneId, mois: '2026-07' })).toThrowError();
    expect(service.budgets()).toEqual([]);
  });

  it('rejects a second budget for the same compte and mois', () => {
    service.create({ compteId: compteCourantId, mois: '2026-07' });

    expect(() => service.create({ compteId: compteCourantId, mois: '2026-07' })).toThrowError();
    expect(service.budgets()).toHaveLength(1);
  });

  it('rejects an invalid mois format', () => {
    expect(() => service.create({ compteId: compteCourantId, mois: 'juillet' })).toThrowError();
  });

  it('adds revenus and depenses and computes the reste à vivre', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Courses',
      montant: 400,
      date: '2026-07-10',
    });

    const synthese = syntheseBudget(service.getById(budget.id)!);
    expect(synthese.totalRevenus).toBe(2000);
    expect(synthese.totalDepenses).toBe(1200);
    expect(synthese.resteAVivre).toBe(800);
  });

  it('computes the reste à vivre with and without enveloppes', () => {
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });

    const synthese = syntheseBudget(service.getById(budget.id)!);
    expect(synthese.totalEnveloppes).toBe(600);
    expect(synthese.resteAVivre).toBe(600);
    expect(synthese.resteAVivreHorsEnveloppes).toBe(1200);
  });

  it('rejects a ligne with a non-positive montant', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });

    expect(() =>
      service.ajouterLigne(budget.id, {
        type: 'depense',
        libelle: 'Erreur',
        montant: 0,
        date: '2026-07-01',
      }),
    ).toThrowError();
    expect(service.getById(budget.id)?.lignes).toEqual([]);
  });

  it('tracks paid depenses through pointage', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const loyer = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Courses',
      montant: 400,
      date: '2026-07-10',
    });

    service.basculerPointage(budget.id, loyer.id);

    const synthese = syntheseBudget(service.getById(budget.id)!);
    expect(synthese.depensesPayees).toBe(800);
    expect(synthese.resteAPayer).toBe(400);
  });

  it('modifies the montant of a ligne', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Courses',
      montant: 400,
      date: '2026-07-10',
    });

    service.modifierMontantLigne(budget.id, ligne.id, 450);

    expect(service.getById(budget.id)?.lignes[0].montant).toBe(450);
  });

  it('rejects a montant modification that is not positive', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Courses',
      montant: 400,
      date: '2026-07-10',
    });

    expect(() => service.modifierMontantLigne(budget.id, ligne.id, 0)).toThrowError();
    expect(service.getById(budget.id)?.lignes[0].montant).toBe(400);
  });

  it('removes a ligne', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });

    service.supprimerLigne(budget.id, ligne.id);

    expect(service.getById(budget.id)?.lignes).toEqual([]);
  });

  it('adds the compte’s active abonnements to a new budget, ignoring inactive ones and other comptes', () => {
    const abonnementService = TestBed.inject(AbonnementService);
    const autreCompteId = compteService.create({
      nom: 'Compte joint',
      type: 'joint',
      soldeInitial: 0,
    }).id;
    abonnementService.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 31,
      sens: 'debit',
      actif: true,
    });
    abonnementService.create({
      compteId: compteCourantId,
      libelle: 'Remboursement mutuelle',
      montant: 25,
      jourPrelevement: 10,
      sens: 'credit',
      actif: true,
    });
    abonnementService.create({
      compteId: compteCourantId,
      libelle: 'Ancien forfait',
      montant: 20,
      jourPrelevement: 15,
      sens: 'debit',
      actif: false,
    });
    abonnementService.create({
      compteId: autreCompteId,
      libelle: 'Assurance habitation',
      montant: 30,
      jourPrelevement: 3,
      sens: 'debit',
      actif: true,
    });

    const budget = service.create({ compteId: compteCourantId, mois: '2026-02' });

    expect(budget.lignes).toHaveLength(2);
    expect(budget.lignes).toContainEqual(
      expect.objectContaining({
        type: 'depense',
        libelle: 'Netflix',
        montant: 13.49,
        // Le 31 est ramené au dernier jour de février.
        date: '2026-02-28',
        pointee: false,
      }),
    );
    expect(budget.lignes).toContainEqual(
      expect.objectContaining({
        type: 'revenu',
        libelle: 'Remboursement mutuelle',
        montant: 25,
        date: '2026-02-10',
      }),
    );
  });

  it('adds the compte’s active enveloppes to a new budget as depenses without date', () => {
    const enveloppeService = TestBed.inject(EnveloppeService);
    const autreCompteId = compteService.create({
      nom: 'Compte joint',
      type: 'joint',
      soldeInitial: 0,
    }).id;
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Ancienne enveloppe',
      montant: 200,
      actif: false,
    });
    enveloppeService.create({
      compteId: autreCompteId,
      libelle: 'Loisirs',
      montant: 500,
      actif: true,
    });

    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });

    expect(budget.lignes).toHaveLength(1);
    expect(budget.lignes[0]).toMatchObject({
      type: 'depense',
      libelle: 'Courses',
      montant: 600,
      pointee: false,
    });
    expect(budget.lignes[0].date).toBeUndefined();
  });

  it('executes a virement programmé on pointage and cancels it on dépointage', () => {
    const virementService = TestBed.inject(VirementService);
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Épargne mensuelle',
      montant: 200,
      date: '2026-07-28',
      compteDestinationId: compteEpargneId,
    });

    service.basculerPointage(budget.id, ligne.id);

    expect(virementService.virements()).toHaveLength(1);
    expect(virementService.virements()[0]).toMatchObject({
      compteSourceId: compteCourantId,
      compteDestinationId: compteEpargneId,
      montant: 200,
      date: '2026-07-28',
    });
    const lignePointee = service.getById(budget.id)!.lignes[0];
    expect(lignePointee.pointee).toBe(true);
    expect(lignePointee.virementId).toBe(virementService.virements()[0].id);

    // Modifier le montant d'un virement exécuté est refusé.
    expect(() => service.modifierMontantLigne(budget.id, ligne.id, 300)).toThrowError();

    service.basculerPointage(budget.id, ligne.id);

    expect(virementService.virements()).toEqual([]);
    expect(service.getById(budget.id)!.lignes[0]).toMatchObject({
      pointee: false,
      virementId: undefined,
    });
  });

  it('rejects a virement programmé toward the budgeted compte or a revenu line', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });

    expect(() =>
      service.ajouterLigne(budget.id, {
        type: 'depense',
        libelle: 'Virement vers soi-même',
        montant: 100,
        date: '2026-07-10',
        compteDestinationId: compteCourantId,
      }),
    ).toThrowError();
    expect(() =>
      service.ajouterLigne(budget.id, {
        type: 'revenu',
        libelle: 'Revenu virement',
        montant: 100,
        date: '2026-07-10',
        compteDestinationId: compteEpargneId,
      }),
    ).toThrowError();
    expect(service.getById(budget.id)?.lignes).toEqual([]);
  });

  it('creates the operation of a dated ligne on the budgeted compte', () => {
    const operationService = TestBed.inject(OperationService);
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });

    service.creerOperationPourLigne(budget.id, ligne.id, {
      libelle: 'Loyer juillet',
      date: '2026-07-06',
      montant: 810,
      statut: 'realise',
      moyenPaiement: 'prelevement',
    });

    expect(operationService.operations()).toHaveLength(1);
    expect(operationService.operations()[0]).toMatchObject({
      compteId: compteCourantId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'prelevement',
      libelle: 'Loyer juillet',
      montant: 810,
      date: '2026-07-06',
    });
    expect(service.getById(budget.id)!.lignes[0].operationId).toBe(
      operationService.operations()[0].id,
    );

    // Une seule opération par ligne.
    expect(() =>
      service.creerOperationPourLigne(budget.id, ligne.id, {
        libelle: 'Loyer juillet',
        date: '2026-07-06',
        montant: 810,
        statut: 'realise',
        moyenPaiement: 'prelevement',
      }),
    ).toThrowError();
  });

  it('rejects creating an operation for an enveloppe line or a virement programmé', () => {
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligneEnveloppe = budget.lignes[0];
    const ligneVirement = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Épargne',
      montant: 200,
      date: '2026-07-28',
      compteDestinationId: compteEpargneId,
    });

    const input = {
      libelle: 'Opération test',
      date: '2026-07-06',
      montant: 100,
      statut: 'realise' as const,
      moyenPaiement: 'carte_bancaire' as const,
    };
    expect(() => service.creerOperationPourLigne(budget.id, ligneEnveloppe.id, input)).toThrowError();
    expect(() => service.creerOperationPourLigne(budget.id, ligneVirement.id, input)).toThrowError();
  });

  it('creates all pending operations at once, skipping enveloppes, virements and converted lines', () => {
    const operationService = TestBed.inject(OperationService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Épargne',
      montant: 200,
      date: '2026-07-28',
      compteDestinationId: compteEpargneId,
    });
    const dejaConvertie = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Assurance',
      montant: 30,
      date: '2026-07-03',
    });
    service.creerOperationPourLigne(budget.id, dejaConvertie.id, {
      libelle: 'Assurance',
      date: '2026-07-03',
      montant: 30,
      statut: 'realise',
      moyenPaiement: 'prelevement',
    });

    const nbCreees = service.creerToutesLesOperations(budget.id, {
      statut: 'en_cours',
      moyenPaiement: 'prelevement',
    });

    // Salaire et Loyer uniquement : l'enveloppe (sans date), le virement et Assurance sont exclus.
    expect(nbCreees).toBe(2);
    expect(operationService.operations()).toHaveLength(3);
    expect(operationService.operations()).toContainEqual(
      expect.objectContaining({
        type: 'depot',
        libelle: 'Salaire',
        montant: 2000,
        date: '2026-07-01',
        statut: 'en_cours',
        moyenPaiement: 'prelevement',
      }),
    );
    expect(operationService.operations()).toContainEqual(
      expect.objectContaining({ type: 'retrait', libelle: 'Loyer', date: '2026-07-05' }),
    );
    expect(service.lignesSansOperation(budget.id)).toEqual([]);
  });

  it('creates several operations for an enveloppe line and tracks its consommation', () => {
    const operationService = TestBed.inject(OperationService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = budget.lignes[0];

    service.creerOperationPourEnveloppe(budget.id, ligne.id, {
      libelle: 'Carrefour',
      date: '2026-07-03',
      montant: 85.5,
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
    });
    service.creerOperationPourEnveloppe(budget.id, ligne.id, {
      libelle: 'Marché',
      date: '2026-07-10',
      montant: 120,
      statut: 'en_cours',
      moyenPaiement: 'carte_bancaire',
    });

    expect(operationService.operations()).toHaveLength(2);
    expect(operationService.operations()[0]).toMatchObject({
      compteId: compteCourantId,
      type: 'retrait',
      libelle: 'Carrefour',
      montant: 85.5,
      date: '2026-07-03',
    });
    const ligneMaj = service.getById(budget.id)!.lignes[0];
    expect(ligneMaj.operationIds).toHaveLength(2);
    expect(service.consommationEnveloppe(ligneMaj)).toBe(205.5);
  });

  it('rejects an enveloppe operation on a dated line or with an invalid montant', () => {
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligneEnveloppe = budget.lignes[0];
    const ligneDatee = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });

    expect(() =>
      service.creerOperationPourEnveloppe(budget.id, ligneDatee.id, {
        libelle: 'Carrefour',
        date: '2026-07-06',
        montant: 50,
        statut: 'realise',
        moyenPaiement: 'carte_bancaire',
      }),
    ).toThrowError();
    expect(() =>
      service.creerOperationPourEnveloppe(budget.id, ligneEnveloppe.id, {
        libelle: 'Carrefour',
        date: '2026-07-06',
        montant: 0,
        statut: 'realise',
        moyenPaiement: 'carte_bancaire',
      }),
    ).toThrowError();
  });

  it('creates a virement from an enveloppe line and counts it in the consommation', () => {
    const virementService = TestBed.inject(VirementService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Épargne loisirs',
      montant: 300,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = budget.lignes[0];

    service.creerVirementPourEnveloppe(budget.id, ligne.id, {
      libelle: 'Virement livret',
      date: '2026-07-15',
      montant: 150,
      compteDestinationId: compteEpargneId,
    });

    expect(virementService.virements()).toHaveLength(1);
    expect(virementService.virements()[0]).toMatchObject({
      compteSourceId: compteCourantId,
      compteDestinationId: compteEpargneId,
      libelle: 'Virement livret',
      montant: 150,
      date: '2026-07-15',
    });
    const ligneMaj = service.getById(budget.id)!.lignes[0];
    expect(ligneMaj.operationIds).toHaveLength(1);
    expect(service.consommationEnveloppe(ligneMaj)).toBe(150);
  });

  it('rejects an enveloppe virement toward an unknown compte or from a dated line', () => {
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligneEnveloppe = budget.lignes[0];
    const ligneDatee = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });

    expect(() =>
      service.creerVirementPourEnveloppe(budget.id, ligneEnveloppe.id, {
        libelle: 'Virement',
        date: '2026-07-15',
        montant: 100,
        compteDestinationId: 'compte-inconnu',
      }),
    ).toThrowError();
    expect(() =>
      service.creerVirementPourEnveloppe(budget.id, ligneDatee.id, {
        libelle: 'Virement',
        date: '2026-07-15',
        montant: 100,
        compteDestinationId: compteEpargneId,
      }),
    ).toThrowError();
  });

  it('attaches an existing operation to a dated ligne and detaches it', () => {
    const operationService = TestBed.inject(OperationService);
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    const operation = operationService.create({
      compteId: compteCourantId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'prelevement',
      libelle: 'Loyer juillet',
      montant: 800,
      date: '2026-07-05',
    });

    service.rattacherOperation(budget.id, ligne.id, operation.id);

    expect(service.getById(budget.id)!.lignes[0].operationId).toBe(operation.id);
    expect(service.rattachementOperation(operation.id)).toMatchObject({
      budget: expect.objectContaining({ id: budget.id }),
      ligne: expect.objectContaining({ id: ligne.id }),
    });

    // Une ligne datée ne reçoit qu'une seule opération.
    const autreOperation = operationService.create({
      compteId: compteCourantId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'prelevement',
      libelle: 'Doublon',
      montant: 10,
      date: '2026-07-06',
    });
    expect(() => service.rattacherOperation(budget.id, ligne.id, autreOperation.id)).toThrowError();

    service.detacherOperation(operation.id);

    expect(service.getById(budget.id)!.lignes[0].operationId).toBeUndefined();
    expect(service.rattachementOperation(operation.id)).toBeUndefined();
  });

  it('attaches several operations to an enveloppe ligne and detaches one of them', () => {
    const operationService = TestBed.inject(OperationService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = budget.lignes[0];
    const creerRetrait = (libelle: string, montant: number) =>
      operationService.create({
        compteId: compteCourantId,
        type: 'retrait',
        statut: 'realise',
        moyenPaiement: 'carte_bancaire',
        libelle,
        montant,
        date: '2026-07-10',
      });
    const carrefour = creerRetrait('Carrefour', 85.5);
    const marche = creerRetrait('Marché', 120);

    service.rattacherOperation(budget.id, ligne.id, carrefour.id);
    service.rattacherOperation(budget.id, ligne.id, marche.id);

    const ligneMaj = service.getById(budget.id)!.lignes[0];
    expect(ligneMaj.operationIds).toEqual([carrefour.id, marche.id]);
    expect(service.consommationEnveloppe(ligneMaj)).toBe(205.5);

    service.detacherOperation(carrefour.id);

    expect(service.getById(budget.id)!.lignes[0].operationIds).toEqual([marche.id]);
  });

  it('rejects attaching an operation with the wrong sens, compte, or already attached', () => {
    const operationService = TestBed.inject(OperationService);
    const autreCompteId = compteService.create({
      nom: 'Compte joint',
      type: 'joint',
      soldeInitial: 0,
    }).id;
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const depense = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    const revenu = service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });

    const depot = operationService.create({
      compteId: compteCourantId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'virement',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });
    // Un dépôt ne peut pas être rattaché à une dépense.
    expect(() => service.rattacherOperation(budget.id, depense.id, depot.id)).toThrowError();

    const autreCompteOperation = operationService.create({
      compteId: autreCompteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'virement',
      libelle: 'Autre compte',
      montant: 100,
      date: '2026-07-01',
    });
    expect(() =>
      service.rattacherOperation(budget.id, revenu.id, autreCompteOperation.id),
    ).toThrowError();

    service.rattacherOperation(budget.id, revenu.id, depot.id);
    const autreBudget = service.create({ compteId: compteCourantId, mois: '2026-08' });
    const autreRevenu = service.ajouterLigne(autreBudget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-08-01',
    });
    // Une opération déjà rattachée ne peut pas l'être une seconde fois.
    expect(() =>
      service.rattacherOperation(autreBudget.id, autreRevenu.id, depot.id),
    ).toThrowError();
  });

  it('lists the lignes rattachables for a given sens', () => {
    const operationService = TestBed.inject(OperationService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    service.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: '2026-07-01',
    });
    service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Épargne',
      montant: 200,
      date: '2026-07-28',
      compteDestinationId: compteEpargneId,
    });
    const loyer = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: '2026-07-05',
    });
    const dejaRattachee = service.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Assurance',
      montant: 30,
      date: '2026-07-03',
    });
    const operation = operationService.create({
      compteId: compteCourantId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'prelevement',
      libelle: 'Assurance',
      montant: 30,
      date: '2026-07-03',
    });
    service.rattacherOperation(budget.id, dejaRattachee.id, operation.id);

    // Retrait : l'enveloppe et le Loyer ; le virement programmé, la ligne déjà
    // rattachée et le revenu sont exclus.
    const pourRetrait = service.lignesRattachables(budget.id, 'retrait');
    expect(pourRetrait.map((l) => l.libelle).sort()).toEqual(['Courses', 'Loyer']);
    expect(pourRetrait).toContainEqual(expect.objectContaining({ id: loyer.id }));

    // Dépôt : le revenu, et l'enveloppe (un dépôt y est un remboursement).
    expect(service.lignesRattachables(budget.id, 'depot').map((l) => l.libelle).sort()).toEqual([
      'Courses',
      'Salaire',
    ]);
  });

  it('attaches a dépôt to an enveloppe ligne as a remboursement that reduces the consommation', () => {
    const operationService = TestBed.inject(OperationService);
    const enveloppeService = TestBed.inject(EnveloppeService);
    enveloppeService.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });
    const ligne = budget.lignes[0];
    const retrait = operationService.create({
      compteId: compteCourantId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Carrefour',
      montant: 120,
      date: '2026-07-03',
    });
    const remboursement = operationService.create({
      compteId: compteCourantId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'virement',
      libelle: 'Remboursement Carrefour',
      montant: 20,
      date: '2026-07-08',
    });

    service.rattacherOperation(budget.id, ligne.id, retrait.id);
    service.rattacherOperation(budget.id, ligne.id, remboursement.id);

    const ligneMaj = service.getById(budget.id)!.lignes[0];
    expect(ligneMaj.operationIds).toEqual([retrait.id, remboursement.id]);
    expect(service.consommationEnveloppe(ligneMaj)).toBe(100);
  });

  it('removes a budget', () => {
    const budget = service.create({ compteId: compteCourantId, mois: '2026-07' });

    service.remove(budget.id);

    expect(service.budgets()).toEqual([]);
  });
});
