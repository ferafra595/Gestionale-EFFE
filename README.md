# EFFE OS

Gestionale interno di EFFE Digital Strategy.

## Stack

- Cloudflare Pages
- Cloudflare Pages Functions
- Cloudflare D1
- Cloudflare R2
- HTML, CSS e JavaScript vanilla
- GitHub

## Stato attuale

EFFE OS gestisce:

- Dashboard agenzia e KPI
- Calendario stile Google Calendar con vista mese / settimana / giorno e drag & drop
- CRM Lead con scheda dedicata, preventivi/appuntamenti collegati e conversione Lead → Cliente
- Scheda cliente completa con servizi multipli ricorrenti / progetto, amministrazione e storico
- Servizi
- Preventivi professionali collegati a clienti/lead, accettazione, 3 template, sconto % o €, anteprima e PDF
- Contratti
- Fatture
- Pagamenti automatici separati per singolo servizio
- Acconti, saldi e residui
- Entrate / Uscite
- Abbonamenti e costi ricorrenti
- Scadenze
- Attrezzatura
- Documenti R2
- Report mensili
- Meta Insights sperimentale
- Statistiche economiche per cliente
- Controllo Agenzia
- Ricerca globale
- Impostazioni e controllo integrità
- Endpoint read-only per briefing K.I.R.A.

Le vecchie aree operative Progetti, Task, Calendario editoriale, ADS e Siti possono ancora esistere nello schema storico D1, ma non fanno parte del flusso principale dell'interfaccia corrente.

## Configurazione Cloudflare

### D1

Binding richiesto:

`DB`

Lo schema iniziale è in `sql/schema.sql`. Le estensioni compatibili vengono applicate da `/api/bootstrap`.

### R2

Binding richiesto:

`BUCKET`

Usato per i documenti caricati dal gestionale.

### Secrets obbligatori

- `ADMIN_PASSWORD`
- `SESSION_SECRET` — almeno 32 caratteri casuali

Il backend rifiuta l'autenticazione se `SESSION_SECRET` non è configurato correttamente.

### Secrets opzionali

- `KIRA_READ_TOKEN` — minimo 32 caratteri, solo per il briefing read-only
- `META_IG_ACCESS_TOKEN`
- `META_IG_USER_ID`

Le variabili Meta servono esclusivamente alle funzioni sperimentali Meta Insights.

## Sicurezza

- Cookie admin HttpOnly, Secure e SameSite=Strict
- Nessun fallback hardcoded per `SESSION_SECRET`
- Headers di sicurezza definiti in `_headers`
- Endpoint `/api/*` protetti dal middleware, salvo login/sessione e il briefing K.I.R.A. che usa un token dedicato
- Token Meta conservati nei secrets Cloudflare, non nel frontend
- Il repository dovrebbe essere **privato**, perché contiene logica e struttura del gestionale interno anche se non contiene i secrets di produzione

## Integrità finanziaria

Da **Impostazioni → Integrità sistema** è possibile eseguire un controllo read-only.

L'endpoint `GET /api/health` verifica:

- incassi superiori all'importo dovuto;
- pagamenti "Pagato" con residuo incoerente;
- pagamenti "Parzialmente pagato" incoerenti;
- rate automatiche duplicate per cliente/mese;
- acconti orfani.

Il controllo non modifica i dati.

## Regole pagamenti

Per i canoni automatici:

1. il cliente deve essere `Attivo`;
2. deve avere un canone mensile > 0;
3. i pagamenti automatici devono essere attivi;
4. la data di inizio pacchetto deve essere valida;
5. eventuali mesi sospesi non generano rate aperte.

Gli acconti sono registrati in `payment_receipts` e generano il relativo movimento contabile. `Conferma incasso` registra soltanto il residuo ancora dovuto.

## Manutenzione

Prima di modificare logiche finanziarie eseguire la checklist in `docs/qa-regression.md`.

L'architettura corrente è descritta in `docs/architecture-v32.md`.

## Deploy

Il repository è collegato a Cloudflare Pages. Non è previsto un build step.

- Build command: vuoto
- Output directory: `.`

Dopo modifiche a Functions, bindings o secrets eseguire un nuovo deploy.
