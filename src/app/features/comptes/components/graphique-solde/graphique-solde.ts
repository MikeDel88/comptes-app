import { Component, computed, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';

export interface PointSolde {
  /** Date au format ISO (AAAA-MM-JJ). */
  date: string;
  /** Solde du compte à la fin de ce jour. */
  solde: number;
}

const LARGEUR = 600;
const HAUTEUR = 200;
const MARGE = { haut: 12, droite: 12, bas: 24, gauche: 56 };

@Component({
  selector: 'app-graphique-solde',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './graphique-solde.html',
})
export class GraphiqueSolde {
  readonly points = input.required<PointSolde[]>();

  readonly largeur = LARGEUR;
  readonly hauteur = HAUTEUR;
  readonly marge = MARGE;

  private readonly indexSurvole = signal<number | null>(null);

  private readonly domaineY = computed(() => {
    const soldes = this.points().map((point) => point.solde);
    let min = Math.min(...soldes);
    let max = Math.max(...soldes);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const marge = (max - min) * 0.1;
    return { min: min - marge, max: max + marge };
  });

  private x(index: number): number {
    const nombre = this.points().length;
    if (nombre <= 1) {
      return MARGE.gauche;
    }
    return MARGE.gauche + (index * (LARGEUR - MARGE.gauche - MARGE.droite)) / (nombre - 1);
  }

  private y(solde: number): number {
    const { min, max } = this.domaineY();
    return MARGE.haut + ((max - solde) * (HAUTEUR - MARGE.haut - MARGE.bas)) / (max - min);
  }

  readonly coordonnees = computed(() =>
    this.points().map((point, index) => ({ ...point, x: this.x(index), y: this.y(point.solde) })),
  );

  readonly ligne = computed(() =>
    this.coordonnees()
      .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`)
      .join(' '),
  );

  readonly aire = computed(() => {
    const coordonnees = this.coordonnees();
    if (coordonnees.length === 0) {
      return '';
    }
    const bas = HAUTEUR - MARGE.bas;
    const premier = coordonnees[0];
    const dernier = coordonnees[coordonnees.length - 1];
    return `${this.ligne()} L${dernier.x},${bas} L${premier.x},${bas} Z`;
  });

  readonly graduationsY = computed(() => {
    const { min, max } = this.domaineY();
    return [min, (min + max) / 2, max].map((valeur) => ({ valeur, y: this.y(valeur) }));
  });

  /** Ordonnée de la ligne zéro, seulement si le solde change de signe sur la période. */
  readonly ligneZero = computed(() => {
    const { min, max } = this.domaineY();
    return min < 0 && max > 0 ? this.y(0) : null;
  });

  readonly pointSurvole = computed(() => {
    const index = this.indexSurvole();
    return index === null ? null : (this.coordonnees()[index] ?? null);
  });

  survoler(event: MouseEvent): void {
    const svg = event.currentTarget as SVGSVGElement;
    const rect = svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * LARGEUR;
    const coordonnees = this.coordonnees();
    if (coordonnees.length === 0) {
      return;
    }
    let plusProche = 0;
    for (let index = 1; index < coordonnees.length; index++) {
      if (Math.abs(coordonnees[index].x - x) < Math.abs(coordonnees[plusProche].x - x)) {
        plusProche = index;
      }
    }
    this.indexSurvole.set(plusProche);
  }

  quitter(): void {
    this.indexSurvole.set(null);
  }
}
