import { TestBed } from '@angular/core/testing';
import { BudgetService } from '../../budgets/services/budget.service';
import { CompteService } from '../../comptes/services/compte.service';
import { EnveloppeService } from '../../enveloppes/services/enveloppe.service';
import { OperationService } from '../../operations/services/operation.service';
import { dateDuJour, moisCourant } from '../models/ajout-rapide.model';
import { AjoutRapideService } from './ajout-rapide.service';

describe('AjoutRapideService', () => {
  let service: AjoutRapideService;
  let compteService: CompteService;
  let operationService: OperationService;
  let budgetService: BudgetService;
  let enveloppeService: EnveloppeService;
  let compteId: string;

  beforeEach(() => {
    try {
      window.localStorage.clear();
    } catch {
      // Stockage indisponible dans cet environnement de test.
    }
    TestBed.configureTestingModule({});
    service = TestBed.inject(AjoutRapideService);
    compteService = TestBed.inject(CompteService);
    operationService = TestBed.inject(OperationService);
    budgetService = TestBed.inject(BudgetService);
    enveloppeService = TestBed.inject(EnveloppeService);
    compteId = compteService.create({
      nom: 'Compte courant',
      type: 'courant',
      soldeInitial: 100,
    }).id;
  });

  it('creates an operation with statut en cours and the current date', () => {
    service.ajouter({
      compteId,
      libelle: 'Courses',
      montant: 42,
      type: 'retrait',
      moyenPaiement: 'carte_bancaire',
    });

    const operations = operationService.getByCompte(compteId);
    expect(operations).toHaveLength(1);
    expect(operations[0].statut).toBe('en_cours');
    expect(operations[0].date).toBe(dateDuJour());
    expect(operations[0].type).toBe('retrait');
    // Une opération en cours n'impacte pas encore le solde.
    expect(compteService.getById(compteId)?.solde).toBe(100);
  });

  it('returns no budget lines when the compte has no budget for the current month', () => {
    expect(service.lignesDisponibles(compteId)).toEqual([]);
  });

  it('lists enveloppe lines and dated lines without operation, excluding virements programmes', () => {
    enveloppeService.create({ compteId, libelle: 'Courses', montant: 600, actif: true });
    const budget = budgetService.create({ compteId, mois: moisCourant() });
    const datee = budgetService.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Loyer',
      montant: 800,
      date: `${moisCourant()}-05`,
    });
    const autreCompteId = compteService.create({
      nom: 'Livret',
      type: 'epargne',
      soldeInitial: 0,
    }).id;
    budgetService.ajouterLigne(budget.id, {
      type: 'depense',
      libelle: 'Épargne',
      montant: 200,
      date: `${moisCourant()}-10`,
      compteDestinationId: autreCompteId,
    });

    const lignes = service.lignesDisponibles(compteId);
    expect(lignes.map((ligne) => ligne.libelle)).toEqual(['Courses', 'Loyer']);
    expect(lignes.map((ligne) => ligne.id)).toContain(datee.id);
  });

  it('attaches the operation to a dated budget line, taking the sens from the line', () => {
    const budget = budgetService.create({ compteId, mois: moisCourant() });
    const ligne = budgetService.ajouterLigne(budget.id, {
      type: 'revenu',
      libelle: 'Salaire',
      montant: 2000,
      date: `${moisCourant()}-01`,
    });

    service.ajouter({
      compteId,
      libelle: 'Salaire',
      montant: 2000,
      type: 'retrait', // ignoré : le sens vient de la ligne (revenu → dépôt)
      moyenPaiement: 'virement',
      ligneBudgetId: ligne.id,
    });

    const operations = operationService.getByCompte(compteId);
    expect(operations).toHaveLength(1);
    expect(operations[0].type).toBe('depot');
    expect(operations[0].statut).toBe('en_cours');
    const ligneApres = budgetService.getById(budget.id)?.lignes.find((l) => l.id === ligne.id);
    expect(ligneApres?.operationId).toBe(operations[0].id);
    // La ligne datée ayant désormais son opération, elle n'est plus proposée.
    expect(service.lignesDisponibles(compteId)).toEqual([]);
  });

  it('attaches the operation to an enveloppe line, which stays available', () => {
    enveloppeService.create({ compteId, libelle: 'Courses', montant: 600, actif: true });
    const budget = budgetService.create({ compteId, mois: moisCourant() });
    const ligne = budget.lignes[0];

    service.ajouter({
      compteId,
      libelle: 'Supermarché',
      montant: 80,
      type: 'retrait',
      moyenPaiement: 'carte_bancaire',
      ligneBudgetId: ligne.id,
    });

    const operations = operationService.getByCompte(compteId);
    expect(operations).toHaveLength(1);
    expect(operations[0].type).toBe('retrait');
    const ligneApres = budgetService.getById(budget.id)?.lignes.find((l) => l.id === ligne.id);
    expect(ligneApres?.operationIds).toEqual([operations[0].id]);
    expect(budgetService.consommationEnveloppe(ligneApres!)).toBe(80);
    // Une enveloppe peut recevoir plusieurs opérations : elle reste proposée.
    expect(service.lignesDisponibles(compteId).map((l) => l.id)).toEqual([ligne.id]);
  });

  it('throws when the budget line does not exist', () => {
    expect(() =>
      service.ajouter({
        compteId,
        libelle: 'Courses',
        montant: 10,
        type: 'retrait',
        moyenPaiement: 'carte_bancaire',
        ligneBudgetId: 'inconnue',
      }),
    ).toThrowError('La ligne du budget du mois en cours est introuvable.');
  });
});
