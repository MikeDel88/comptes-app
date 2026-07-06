import { TestBed } from '@angular/core/testing';
import { CompteService } from '../../comptes/services/compte.service';
import { datePrelevement } from '../models/abonnement.model';
import { AbonnementService } from './abonnement.service';

describe('AbonnementService', () => {
  let service: AbonnementService;
  let compteCourantId: string;
  let compteEpargneId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(AbonnementService);
    const compteService = TestBed.inject(CompteService);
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

  it('starts with no abonnements', () => {
    expect(service.abonnements()).toEqual([]);
  });

  it('creates an abonnement on a compte courant', () => {
    const abonnement = service.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 5,
      sens: 'debit',
      actif: true,
    });

    expect(abonnement).toMatchObject({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      actif: true,
    });
    expect(service.getById(abonnement.id)).toEqual(abonnement);
  });

  it('rejects an abonnement on a compte that is neither courant nor joint', () => {
    expect(() =>
      service.create({
        compteId: compteEpargneId,
        libelle: 'Netflix',
        montant: 13.49,
        jourPrelevement: 5,
        sens: 'debit',
        actif: true,
      }),
    ).toThrowError();
    expect(service.abonnements()).toEqual([]);
  });

  it('rejects an abonnement with a non-positive montant', () => {
    expect(() =>
      service.create({
        compteId: compteCourantId,
        libelle: 'Macif',
        montant: 0,
        jourPrelevement: 5,
        sens: 'debit',
        actif: true,
      }),
    ).toThrowError();
    expect(service.abonnements()).toEqual([]);
  });

  it('rejects an abonnement with an empty libelle', () => {
    expect(() =>
      service.create({
        compteId: compteCourantId,
        libelle: '  ',
        montant: 10,
        jourPrelevement: 5,
        sens: 'debit',
        actif: true,
      }),
    ).toThrowError();
  });

  it('rejects a jour de prélèvement outside 1-31', () => {
    for (const jourPrelevement of [0, 32]) {
      expect(() =>
        service.create({
          compteId: compteCourantId,
          libelle: 'Macif',
          montant: 10,
          jourPrelevement,
          sens: 'debit',
          actif: true,
        }),
      ).toThrowError();
    }
  });

  it('updates an abonnement', () => {
    const abonnement = service.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 5,
      sens: 'debit',
      actif: true,
    });

    service.update(abonnement.id, { montant: 15.99, jourPrelevement: 10 });

    expect(service.getById(abonnement.id)).toMatchObject({ montant: 15.99, jourPrelevement: 10 });
  });

  it('rejects moving an abonnement to a compte épargne', () => {
    const abonnement = service.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 5,
      sens: 'debit',
      actif: true,
    });

    expect(() => service.update(abonnement.id, { compteId: compteEpargneId })).toThrowError();
    expect(service.getById(abonnement.id)?.compteId).toBe(compteCourantId);
  });

  it('toggles actif and filters actifsPourCompte accordingly', () => {
    const netflix = service.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 5,
      sens: 'debit',
      actif: true,
    });
    service.create({
      compteId: compteCourantId,
      libelle: 'Ancien forfait',
      montant: 20,
      jourPrelevement: 15,
      sens: 'debit',
      actif: false,
    });

    expect(service.actifsPourCompte(compteCourantId)).toEqual([netflix]);
    expect(service.actifsPourCompte('autre-compte')).toEqual([]);

    service.basculerActif(netflix.id);

    expect(service.actifsPourCompte(compteCourantId)).toEqual([]);
  });

  it('removes an abonnement', () => {
    const abonnement = service.create({
      compteId: compteCourantId,
      libelle: 'Netflix',
      montant: 13.49,
      jourPrelevement: 5,
      sens: 'debit',
      actif: true,
    });

    service.remove(abonnement.id);

    expect(service.abonnements()).toEqual([]);
  });
});

describe('datePrelevement', () => {
  it('builds the date for the given month and day', () => {
    expect(datePrelevement('2026-07', 5)).toBe('2026-07-05');
  });

  it('clamps the day to the last day of the month', () => {
    expect(datePrelevement('2026-02', 31)).toBe('2026-02-28');
    expect(datePrelevement('2024-02', 31)).toBe('2024-02-29');
  });
});
