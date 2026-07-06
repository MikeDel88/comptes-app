import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CompteService } from '../../../comptes/services/compte.service';
import { VirementService } from '../../services/virement.service';
import { Virement } from '../../models/virement.model';

@Component({
  selector: 'app-virement-list',
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './virement-list.html',
})
export class VirementList {
  private readonly compteService = inject(CompteService);
  private readonly virementService = inject(VirementService);

  readonly virements = computed(() =>
    [...this.virementService.virements()].sort((a, b) => b.date.localeCompare(a.date)),
  );

  readonly confirmationAnnulationId = signal<string | null>(null);

  nomCompte(id: string): string {
    return this.compteService.getById(id)?.nom ?? 'Compte supprimé';
  }

  demanderAnnulation(id: string): void {
    this.confirmationAnnulationId.set(id);
  }

  refuserAnnulation(): void {
    this.confirmationAnnulationId.set(null);
  }

  confirmerAnnulation(virement: Virement): void {
    this.virementService.remove(virement.id);
    this.confirmationAnnulationId.set(null);
  }
}
