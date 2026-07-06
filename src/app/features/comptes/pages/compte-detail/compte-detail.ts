import { Component, computed, inject } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { CompteService } from '../../services/compte.service';
import { OperationService } from '../../../operations/services/operation.service';
import { GraphiqueSolde, PointSolde } from '../../components/graphique-solde/graphique-solde';
import { TypeCompte, libelleTypeCompte } from '../../models/compte.model';
import {
  Operation,
  STATUTS_OPERATION,
  StatutOperation,
  TypeOperation,
  libelleTypeOperation,
  montantSigne,
} from '../../../operations/models/operation.model';

const BADGE_CLASSES: Record<TypeCompte, string> = {
  courant: 'bg-blue-100 text-blue-800',
  epargne: 'bg-emerald-100 text-emerald-800',
  joint: 'bg-violet-100 text-violet-800',
  titres: 'bg-amber-100 text-amber-800',
};

const OPERATION_BADGE_CLASSES: Record<TypeOperation, string> = {
  depot: 'bg-emerald-100 text-emerald-800',
  retrait: 'bg-rose-100 text-rose-800',
};

/** Date locale au format ISO (AAAA-MM-JJ), comme celui des opérations. */
function dateIso(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  const jour = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mois}-${jour}`;
}

const STATUT_BADGE_CLASSES: Record<StatutOperation, string> = {
  en_cours: 'bg-amber-100 text-amber-800',
  non_realise: 'bg-slate-100 text-slate-600',
  realise: 'bg-blue-100 text-blue-800',
};

@Component({
  selector: 'app-compte-detail',
  imports: [RouterLink, DecimalPipe, DatePipe, GraphiqueSolde],
  templateUrl: './compte-detail.html',
})
export class CompteDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly compteService = inject(CompteService);
  private readonly operationService = inject(OperationService);

  private readonly id = toSignal(this.route.paramMap.pipe(map((params) => params.get('id')!)), {
    requireSync: true,
  });

  readonly compte = computed(() => this.compteService.getById(this.id()));

  readonly operationsEnAttente = computed(() =>
    this.operationService
      .getEnAttente(this.id())
      .sort((a, b) => b.date.localeCompare(a.date)),
  );
  readonly nombreEnAttente = computed(() => this.operationsEnAttente().length);
  readonly soldeTheorique = computed(
    () => (this.compte()?.solde ?? 0) + this.operationService.montantEnAttente(this.id()),
  );

  /**
   * Solde du compte à la fin de chacun des 30 derniers jours, reconstruit à rebours
   * depuis le solde actuel en retirant l'impact des opérations réalisées de chaque jour.
   */
  readonly historiqueSolde = computed<PointSolde[]>(() => {
    const compte = this.compte();
    if (!compte) {
      return [];
    }
    const realisees = this.operationService
      .getByCompte(this.id())
      .filter((operation) => operation.statut === 'realise');
    const aujourdHui = dateIso(new Date());
    // Les opérations réalisées datées après aujourd'hui impactent déjà le solde :
    // on les retire pour obtenir le solde « à ce jour ».
    let solde =
      compte.solde -
      realisees
        .filter((operation) => operation.date > aujourdHui)
        .reduce((total, operation) => total + montantSigne(operation), 0);
    const points: PointSolde[] = [];
    const jour = new Date();
    for (let i = 0; i < 30; i++) {
      const iso = dateIso(jour);
      points.push({ date: iso, solde });
      solde -= realisees
        .filter((operation) => operation.date === iso)
        .reduce((total, operation) => total + montantSigne(operation), 0);
      jour.setDate(jour.getDate() - 1);
    }
    return points.reverse();
  });

  readonly statutsOperation = STATUTS_OPERATION;
  readonly libelleType = libelleTypeCompte;
  readonly libelleTypeOperation = libelleTypeOperation;
  readonly montantSigne = montantSigne;

  badgeClasses(type: TypeCompte): string {
    return BADGE_CLASSES[type];
  }

  operationBadgeClasses(type: TypeOperation): string {
    return OPERATION_BADGE_CLASSES[type];
  }

  statutBadgeClasses(statut: StatutOperation): string {
    return STATUT_BADGE_CLASSES[statut];
  }

  changerStatut(operation: Operation, event: Event): void {
    const statut = (event.target as HTMLSelectElement).value as StatutOperation;
    this.operationService.changerStatut(operation.id, statut);
  }
}
