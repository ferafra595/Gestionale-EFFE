# Architettura EFFE OS — v31

## Obiettivo

EFFE OS è un gestionale interno monoutente per EFFE Digital Strategy, costruito per restare semplice da distribuire e mantenere su Cloudflare.

## Stack

- Frontend statico: HTML + CSS + JavaScript vanilla
- Hosting: Cloudflare Pages
- Backend: Cloudflare Pages Functions
- Database: Cloudflare D1
- File storage: Cloudflare R2
- Repository: GitHub

## Frontend

La UI resta senza framework e senza build step.

File principali:

- `index.html`: shell HTML e caricamento script
- `assets/app.js`: core UI, stato, navigazione, helper, pagine generali
- `assets/pages/payments.js`: pagina Pagamenti, acconti, residui e saldo
- `assets/pages/quotes.js`: generatore Preventivi, sconti, anteprima e conversioni
- `assets/style.css`: design system e responsive

I file in `assets/pages/` vengono caricati prima di `app.js`. Le funzioni pagina usano gli helper globali definiti nel core; non è richiesto un bundler.

## Backend

Le Pages Functions sono organizzate per dominio:

- `functions/api/payments/`: sync, acconti e conferma incasso
- `functions/api/clients/[id]/pauses.js`: sospensioni canone
- `functions/api/subscriptions/`: costi ricorrenti
- `functions/api/social/`: Meta Insights sperimentale
- `functions/api/kira/`: briefing read-only
- `functions/api/data/[[path]].js`: CRUD controllato sulle entità abilitate
- `functions/api/dashboard.js`: KPI dashboard
- `functions/api/analytics.js`: statistiche economiche
- `functions/api/health.js`: diagnostica integrità finanziaria

## Autenticazione

- Sessione singolo amministratore
- Cookie `effe_session`
- `HttpOnly`, `Secure`, `SameSite=Strict`
- `SESSION_SECRET` obbligatorio e minimo 32 caratteri
- Nessun secret salvato nel repository

Il middleware protegge gli endpoint `/api/*`. Le uniche eccezioni sono login/sessione e il briefing K.I.R.A.; quest'ultimo richiede un Bearer token dedicato.

## Modello pagamenti

La rata mantiene sempre l'importo nominale.

Gli incassi possono arrivare da:

1. transazione legacy collegata direttamente a `payments.id`;
2. uno o più `payment_receipts` per acconti e saldi.

Il residuo è:

`max(0, importo rata - incassi registrati)`

Regole:

- `Da pagare` / `Scaduto`: nessun saldo completo;
- `Parzialmente pagato`: incasso > 0 e residuo > 0;
- `Pagato`: residuo 0;
- `Conferma incasso` registra solo il residuo;
- ogni acconto crea il proprio movimento in Entrate/Uscite.

## Canoni automatici

`functions/api/payments/sync.js` genera una rata per cliente/mese quando:

- cliente = Attivo;
- canone mensile > 0;
- pagamenti automatici = attivi;
- il mese è compreso nel periodo pacchetto;
- il mese non è sospeso.

Rate pagate, annullate o parzialmente pagate non vengono distrutte dal sync.

## Preventivi

La sezione Preventivi usa snapshot cliente e JSON delle voci per preservare il documento anche se l'anagrafica cambia successivamente.

Ogni voce supporta:

- descrizione;
- quantità;
- prezzo;
- periodicità;
- IVA;
- sconto percentuale;
- sconto fisso in euro.

## Bootstrap DB

`functions/api/bootstrap.js` applica aggiunte compatibili e crea tabelle mancanti.

Non usare nuove modifiche manuali D1 senza prima verificare che siano compatibili con installazioni esistenti.

## Regola per le future modifiche

Prima di intervenire su pagamenti, clienti, pacchetti o preventivi:

1. leggere il file corrente dal repository;
2. evitare patch esterne che sovrascrivono funzioni runtime;
3. modificare la fonte principale;
4. eseguire il controllo sintassi;
5. seguire `docs/qa-regression.md`;
6. usare `Impostazioni → Integrità sistema` dopo il deploy.

## Debito tecnico residuo

`assets/app.js` è ancora il file frontend più grande. La modularizzazione deve continuare gradualmente solo quando una sezione viene modificata in modo sostanziale, evitando una riscrittura totale che aumenterebbe il rischio regressioni.
