import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { libelleTypeCompte } from '../../../comptes/models/compte.model';
import { EnveloppeService } from '../../services/enveloppe.service';
import { Enveloppe } from '../../models/enveloppe.model';

interface GroupeCompte {
  compteId: string;
  nomCompte: string;
  typeCompte: string;
  enveloppes: Enveloppe[];
  /** Total mensuel des enveloppes actives du compte. */
  totalActives: number;
}

@Component({
  selector: 'app-enveloppe-list',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './enveloppe-list.html',
})
export class EnveloppeList {
  private readonly enveloppeService = inject(EnveloppeService);
  private readonly compteService = inject(CompteService);

  readonly groupes = computed<GroupeCompte[]>(() => {
    const parCompte = new Map<string, GroupeCompte>();
    for (const enveloppe of [...this.enveloppeService.enveloppes()].sort((a, b) =>
      a.libelle.localeCompare(b.libelle, 'fr'),
    )) {
      let groupe = parCompte.get(enveloppe.compteId);
      if (!groupe) {
        const compte = this.compteService.getById(enveloppe.compteId);
        groupe = {
          compteId: enveloppe.compteId,
          nomCompte: compte?.nom ?? 'Compte supprimé',
          typeCompte: compte ? libelleTypeCompte(compte.type) : '',
          enveloppes: [],
          totalActives: 0,
        };
        parCompte.set(enveloppe.compteId, groupe);
      }
      groupe.enveloppes.push(enveloppe);
      if (enveloppe.actif) {
        groupe.totalActives += enveloppe.montant;
      }
    }
    return [...parCompte.values()].sort((a, b) => a.nomCompte.localeCompare(b.nomCompte, 'fr'));
  });

  /** Total mensuel des enveloppes actives, pour situer leur poids dans le budget. */
  readonly totalActives = computed(() =>
    this.enveloppeService.actives().reduce((somme, e) => somme + e.montant, 0),
  );

  readonly confirmationSuppressionId = signal<string | null>(null);

  basculerActif(enveloppe: Enveloppe): void {
    this.enveloppeService.basculerActif(enveloppe.id);
  }

  demanderSuppression(id: string): void {
    this.confirmationSuppressionId.set(id);
  }

  refuserSuppression(): void {
    this.confirmationSuppressionId.set(null);
  }

  confirmerSuppression(enveloppe: Enveloppe): void {
    this.enveloppeService.remove(enveloppe.id);
    this.confirmationSuppressionId.set(null);
  }
}
