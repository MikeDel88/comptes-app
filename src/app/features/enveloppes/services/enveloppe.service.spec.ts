import { TestBed } from '@angular/core/testing';
import { CompteService } from '../../comptes/services/compte.service';
import { EnveloppeService } from './enveloppe.service';

describe('EnveloppeService', () => {
  let service: EnveloppeService;
  let compteCourantId: string;
  let compteEpargneId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(EnveloppeService);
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

  it('starts with no enveloppes', () => {
    expect(service.enveloppes()).toEqual([]);
  });

  it('creates an enveloppe on a compte courant', () => {
    const enveloppe = service.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });

    expect(enveloppe).toMatchObject({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    expect(service.getById(enveloppe.id)).toEqual(enveloppe);
  });

  it('rejects an enveloppe on a compte that is neither courant nor joint', () => {
    expect(() =>
      service.create({
        compteId: compteEpargneId,
        libelle: 'Courses',
        montant: 600,
        actif: true,
      }),
    ).toThrowError();
    expect(service.enveloppes()).toEqual([]);
  });

  it('rejects an enveloppe with a non-positive montant', () => {
    expect(() =>
      service.create({
        compteId: compteCourantId,
        libelle: 'Loisirs',
        montant: 0,
        actif: true,
      }),
    ).toThrowError();
    expect(service.enveloppes()).toEqual([]);
  });

  it('rejects an enveloppe with an empty libelle', () => {
    expect(() =>
      service.create({
        compteId: compteCourantId,
        libelle: '  ',
        montant: 100,
        actif: true,
      }),
    ).toThrowError();
  });

  it('updates an enveloppe', () => {
    const enveloppe = service.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });

    service.update(enveloppe.id, { montant: 650 });

    expect(service.getById(enveloppe.id)).toMatchObject({ montant: 650 });
  });

  it('rejects moving an enveloppe to a compte épargne', () => {
    const enveloppe = service.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });

    expect(() => service.update(enveloppe.id, { compteId: compteEpargneId })).toThrowError();
    expect(service.getById(enveloppe.id)?.compteId).toBe(compteCourantId);
  });

  it('toggles actif and filters activesPourCompte accordingly', () => {
    const courses = service.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });
    service.create({
      compteId: compteCourantId,
      libelle: 'Ancienne enveloppe',
      montant: 200,
      actif: false,
    });

    expect(service.activesPourCompte(compteCourantId)).toEqual([courses]);
    expect(service.activesPourCompte('autre-compte')).toEqual([]);

    service.basculerActif(courses.id);

    expect(service.activesPourCompte(compteCourantId)).toEqual([]);
  });

  it('removes an enveloppe', () => {
    const enveloppe = service.create({
      compteId: compteCourantId,
      libelle: 'Courses',
      montant: 600,
      actif: true,
    });

    service.remove(enveloppe.id);

    expect(service.enveloppes()).toEqual([]);
  });
});
