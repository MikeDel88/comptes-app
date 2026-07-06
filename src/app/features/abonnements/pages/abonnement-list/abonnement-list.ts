import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { libelleTypeCompte } from '../../../comptes/models/compte.model';
import { AbonnementService } from '../../services/abonnement.service';
import { Abonnement } from '../../models/abonnement.model';

interface GroupeCompte {
  compteId: string;
  nomCompte: string;
  typeCompte: string;
  abonnements: Abonnement[];
  /** Total mensuel des débits actifs du compte. */
  totalDebitsActifs: number;
}

@Component({
  selector: 'app-abonnement-list',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './abonnement-list.html',
})
export class AbonnementList {
  private readonly abonnementService = inject(AbonnementService);
  private readonly compteService = inject(CompteService);

  readonly groupes = computed<GroupeCompte[]>(() => {
    const parCompte = new Map<string, GroupeCompte>();
    for (const abonnement of [...this.abonnementService.abonnements()].sort((a, b) =>
      a.libelle.localeCompare(b.libelle, 'fr'),
    )) {
      let groupe = parCompte.get(abonnement.compteId);
      if (!groupe) {
        const compte = this.compteService.getById(abonnement.compteId);
        groupe = {
          compteId: abonnement.compteId,
          nomCompte: compte?.nom ?? 'Compte supprimé',
          typeCompte: compte ? libelleTypeCompte(compte.type) : '',
          abonnements: [],
          totalDebitsActifs: 0,
        };
        parCompte.set(abonnement.compteId, groupe);
      }
      groupe.abonnements.push(abonnement);
      if (abonnement.actif && abonnement.sens === 'debit') {
        groupe.totalDebitsActifs += abonnement.montant;
      }
    }
    return [...parCompte.values()].sort((a, b) => a.nomCompte.localeCompare(b.nomCompte, 'fr'));
  });

  /** Total mensuel des débits actifs, pour situer le poids des abonnements. */
  readonly totalDebitsActifs = computed(() =>
    this.abonnementService
      .actifs()
      .filter((a) => a.sens === 'debit')
      .reduce((somme, a) => somme + a.montant, 0),
  );

  readonly confirmationSuppressionId = signal<string | null>(null);

  basculerActif(abonnement: Abonnement): void {
    this.abonnementService.basculerActif(abonnement.id);
  }

  demanderSuppression(id: string): void {
    this.confirmationSuppressionId.set(id);
  }

  refuserSuppression(): void {
    this.confirmationSuppressionId.set(null);
  }

  confirmerSuppression(abonnement: Abonnement): void {
    this.abonnementService.remove(abonnement.id);
    this.confirmationSuppressionId.set(null);
  }
}
