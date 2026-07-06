import { TestBed } from '@angular/core/testing';
import { CompteService } from '../../comptes/services/compte.service';
import { OperationService } from '../../operations/services/operation.service';
import { VirementService } from './virement.service';

describe('VirementService', () => {
  let service: VirementService;
  let compteService: CompteService;
  let operationService: OperationService;
  let sourceId: string;
  let destinationId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(VirementService);
    compteService = TestBed.inject(CompteService);
    operationService = TestBed.inject(OperationService);
    sourceId = compteService.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    }).id;
    destinationId = compteService.create({
      nom: 'Livret A',
      type: 'epargne',
      soldeInitial: 500,
    }).id;
  });

  it('starts with no virements', () => {
    expect(service.virements()).toEqual([]);
  });

  it('debits the source and credits the destination', () => {
    service.create({
      compteSourceId: sourceId,
      compteDestinationId: destinationId,
      libelle: 'Épargne mensuelle',
      montant: 40,
      date: '2026-07-01',
    });

    expect(compteService.getById(sourceId)?.solde).toBe(60);
    expect(compteService.getById(destinationId)?.solde).toBe(540);
  });

  it('creates a retrait and a depot operation linked to the virement', () => {
    const virement = service.create({
      compteSourceId: sourceId,
      compteDestinationId: destinationId,
      libelle: 'Épargne mensuelle',
      montant: 40,
      date: '2026-07-01',
    });

    const debit = operationService.getById(virement.operationDebitId);
    const credit = operationService.getById(virement.operationCreditId);
    expect(debit).toMatchObject({
      compteId: sourceId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'virement',
      montant: 40,
    });
    expect(credit).toMatchObject({
      compteId: destinationId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'virement',
      montant: 40,
    });
  });

  it('rejects a virement to the same compte', () => {
    expect(() =>
      service.create({
        compteSourceId: sourceId,
        compteDestinationId: sourceId,
        libelle: 'Erreur',
        montant: 10,
        date: '2026-07-01',
      }),
    ).toThrowError();
    expect(service.virements()).toEqual([]);
    expect(compteService.getById(sourceId)?.solde).toBe(100);
  });

  it('rejects a virement with a non-positive montant', () => {
    expect(() =>
      service.create({
        compteSourceId: sourceId,
        compteDestinationId: destinationId,
        libelle: 'Erreur',
        montant: 0,
        date: '2026-07-01',
      }),
    ).toThrowError();
    expect(service.virements()).toEqual([]);
  });

  it('cancels a virement and restores both soldes', () => {
    const virement = service.create({
      compteSourceId: sourceId,
      compteDestinationId: destinationId,
      libelle: 'Épargne mensuelle',
      montant: 40,
      date: '2026-07-01',
    });

    service.remove(virement.id);

    expect(service.virements()).toEqual([]);
    expect(operationService.operations()).toEqual([]);
    expect(compteService.getById(sourceId)?.solde).toBe(100);
    expect(compteService.getById(destinationId)?.solde).toBe(500);
  });

  it('lists the virements of a compte, most recent first', () => {
    service.create({
      compteSourceId: sourceId,
      compteDestinationId: destinationId,
      libelle: 'Ancien',
      montant: 10,
      date: '2026-06-15',
    });
    service.create({
      compteSourceId: destinationId,
      compteDestinationId: sourceId,
      libelle: 'Récent',
      montant: 20,
      date: '2026-07-05',
    });

    const libelles = service.getByCompte(sourceId).map((v) => v.libelle);
    expect(libelles).toEqual(['Récent', 'Ancien']);
  });
});
