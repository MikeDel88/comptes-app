import { TestBed } from '@angular/core/testing';
import { CompteService } from '../../comptes/services/compte.service';
import { OperationService } from './operation.service';

describe('OperationService', () => {
  let service: OperationService;
  let compteService: CompteService;
  let compteId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(OperationService);
    compteService = TestBed.inject(CompteService);
    compteId = compteService.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    }).id;
  });

  it('starts with no operations', () => {
    expect(service.operations()).toEqual([]);
  });

  it('creates a realized depot and credits the compte', () => {
    const operation = service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });

    expect(service.getByCompte(compteId)).toHaveLength(1);
    expect(operation.date).toBe('2026-07-01');
    expect(compteService.getById(compteId)?.solde).toBe(150);
  });

  it('creates a realized retrait and debits the compte', () => {
    service.create({
      compteId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Courses',
      montant: 30,
      date: '2026-07-02',
    });

    expect(compteService.getById(compteId)?.solde).toBe(70);
  });

  it('does not touch the solde for an operation that is not realized', () => {
    service.create({
      compteId,
      type: 'retrait',
      statut: 'en_cours',
      moyenPaiement: 'cheque',
      libelle: 'Chèque émis',
      montant: 30,
      date: '2026-07-02',
    });
    service.create({
      compteId,
      type: 'depot',
      statut: 'non_realise',
      moyenPaiement: 'virement',
      libelle: 'Virement attendu',
      montant: 200,
      date: '2026-07-03',
    });

    expect(service.getByCompte(compteId)).toHaveLength(2);
    expect(compteService.getById(compteId)?.solde).toBe(100);
  });

  it('applies the impact when an operation becomes realized', () => {
    const operation = service.create({
      compteId,
      type: 'retrait',
      statut: 'en_cours',
      moyenPaiement: 'cheque',
      libelle: 'Chèque émis',
      montant: 30,
      date: '2026-07-02',
    });
    expect(compteService.getById(compteId)?.solde).toBe(100);

    service.update(operation.id, {
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Chèque émis',
      montant: 30,
      date: '2026-07-02',
    });

    expect(compteService.getById(compteId)?.solde).toBe(70);
  });

  it('reverses the impact when a realized operation is cancelled', () => {
    const operation = service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });
    expect(compteService.getById(compteId)?.solde).toBe(150);

    service.update(operation.id, {
      type: 'depot',
      statut: 'non_realise',
      moyenPaiement: 'virement',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });

    expect(compteService.getById(compteId)?.solde).toBe(100);
  });

  it('updates an operation and readjusts the solde', () => {
    const operation = service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });

    service.update(operation.id, {
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Courses',
      montant: 20,
      date: '2026-07-03',
    });

    const updated = service.getById(operation.id);
    expect(updated?.libelle).toBe('Courses');
    expect(updated?.type).toBe('retrait');
    expect(updated?.statut).toBe('realise');
    expect(updated?.date).toBe('2026-07-03');
    // 100 + 50 (dépôt annulé) puis -20 (retrait) => 80
    expect(compteService.getById(compteId)?.solde).toBe(80);
  });

  it('removes a realized operation and reverses its impact', () => {
    const operation = service.create({
      compteId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Courses',
      montant: 30,
      date: '2026-07-02',
    });

    service.remove(operation.id);

    expect(service.operations()).toEqual([]);
    expect(compteService.getById(compteId)?.solde).toBe(100);
  });

  it('removes a non-realized operation without touching the solde', () => {
    const operation = service.create({
      compteId,
      type: 'retrait',
      statut: 'en_cours',
      moyenPaiement: 'cheque',
      libelle: 'Chèque émis',
      montant: 30,
      date: '2026-07-02',
    });

    service.remove(operation.id);

    expect(service.operations()).toEqual([]);
    expect(compteService.getById(compteId)?.solde).toBe(100);
  });

  it('removes all operations of a compte without touching the solde', () => {
    service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });
    service.create({
      compteId,
      type: 'retrait',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Courses',
      montant: 30,
      date: '2026-07-02',
    });

    service.removeByCompte(compteId);

    expect(service.operations()).toEqual([]);
    expect(compteService.getById(compteId)?.solde).toBe(120);
  });

  it('computes the pending operations and their impact', () => {
    service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Salaire',
      montant: 50,
      date: '2026-07-01',
    });
    service.create({
      compteId,
      type: 'retrait',
      statut: 'en_cours',
      moyenPaiement: 'cheque',
      libelle: 'Chèque émis',
      montant: 30,
      date: '2026-07-02',
    });
    service.create({
      compteId,
      type: 'depot',
      statut: 'non_realise',
      moyenPaiement: 'virement',
      libelle: 'Virement attendu',
      montant: 200,
      date: '2026-07-03',
    });

    expect(service.getEnAttente(compteId)).toHaveLength(2);
    // -30 (retrait en cours) + 200 (dépôt non réalisé) => +170
    expect(service.montantEnAttente(compteId)).toBe(170);
    // Solde actuel : 100 + 50 réalisés = 150 ; solde théorique attendu : 320.
    expect((compteService.getById(compteId)?.solde ?? 0) + service.montantEnAttente(compteId)).toBe(
      320,
    );
  });

  it('sorts operations by date, most recent first', () => {
    service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Ancienne',
      montant: 1,
      date: '2026-06-15',
    });
    service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Récente',
      montant: 1,
      date: '2026-07-05',
    });
    service.create({
      compteId,
      type: 'depot',
      statut: 'realise',
      moyenPaiement: 'carte_bancaire',
      libelle: 'Moyenne',
      montant: 1,
      date: '2026-07-01',
    });

    const libelles = service.getByCompte(compteId).map((o) => o.libelle);
    expect(libelles).toEqual(['Récente', 'Moyenne', 'Ancienne']);
  });
});
