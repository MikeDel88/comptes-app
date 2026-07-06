import { TestBed } from '@angular/core/testing';
import { CompteService } from './compte.service';

describe('CompteService', () => {
  let service: CompteService;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(CompteService);
  });

  it('starts with no comptes', () => {
    expect(service.comptes()).toEqual([]);
  });

  it('creates a compte', () => {
    const compte = service.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    });

    expect(service.comptes()).toHaveLength(1);
    expect(service.getById(compte.id)?.solde).toBe(100);
    expect(service.getById(compte.id)?.type).toBe('courant');
  });

  it('updates a compte without changing its solde', () => {
    const compte = service.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    });

    service.update(compte.id, { nom: 'Compte épargne', type: 'epargne' });

    const updated = service.getById(compte.id);
    expect(updated?.nom).toBe('Compte épargne');
    expect(updated?.type).toBe('epargne');
    expect(updated?.solde).toBe(100);
  });

  it('removes a compte', () => {
    const compte = service.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    });

    service.remove(compte.id);

    expect(service.comptes()).toEqual([]);
  });
});
