# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Angular 22 application (standalone components, no NgModules), generated with Angular CLI 22.0.5. Currently a fresh scaffold — no custom architecture or routes have been added yet.

Application de gestion de comptes bancaires. Fonctionnalités attendues :

- **Comptes** — CRUD complet (création, consultation, modification, suppression).
- **Opérations bancaires** — CRUD complet sur les opérations (dépôts, retraits, etc.) rattachées à un compte.
- **Ajout rapide d'opération** — depuis la page principale, ajout rapide d'une opération bancaire sur un compte : on saisit le libellé et le montant ; le statut est « en cours » et la date est celle du jour par défaut. En option, l'opération peut être liée à une ligne du budget du mois en cours.
- **Virements** — possibilité d'effectuer un virement entre deux comptes (débit d'un compte, crédit d'un autre, dans une seule opération).
- **Budget mensuel** — réalisation d'un budget pour un compte courant ou joint, pour chaque mois. Le budget regroupe des revenus et des dépenses, chacun avec un montant et une date. Il permet de calculer le reste à vivre (revenus − dépenses) et de connaître les dépenses encore possibles une fois que tout est payé.
- **Abonnements** — gestion des prélèvements réguliers (ex. Macif, Netflix) : chaque abonnement est rattaché à un compte courant ou joint et a un libellé, un montant, une date de prélèvement (jour du mois), un sens (débit ou crédit) et un statut actif/inactif. À la création d'un budget mensuel, chaque abonnement actif du compte budgété est automatiquement ajouté au budget (en dépense s'il est au débit, en revenu s'il est au crédit).
- **Enveloppes** — même principe que les abonnements, mais pour les dépenses sans date précise, rattachées à un budget (ex. une enveloppe de 600 € pour les courses, 500 € pour les loisirs). Chaque enveloppe est rattachée à un compte courant ou joint et a un libellé, un montant et un statut actif/inactif. À la création d'un budget mensuel, chaque enveloppe active du compte budgété est automatiquement ajoutée au budget en dépense (sans date).

## Commands

- `npm start` / `ng serve` — run the dev server at `http://localhost:4200/`, live reload on file changes.
- `ng build` — production build, output to `dist/`.
- `ng test` — run unit tests via the Vitest builder (`@angular/build:unit-test`).
- `ng generate component <name>` — scaffold a new component (see `ng generate --help` for other schematics).

There is no e2e testing framework configured.

## Architecture

- Bootstrap entry: `src/main.ts` → root component `src/app/app.ts` (`App`), configured via `src/app/app.config.ts` (`ApplicationConfig`).
- Routing: `src/app/app.routes.ts` exports `routes` (currently empty), wired up via `provideRouter(routes)` in `app.config.ts`.
- Components are standalone (`imports: [...]` directly on `@Component`, no `NgModule`).
- Styling: global styles in `src/styles.css`; per-component styles co-located (e.g. `app.css`).
- Formatting: Prettier config in `.prettierrc` (100 char width, single quotes, `angular` parser for `*.html`).
