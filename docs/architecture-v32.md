# Architettura EFFE OS — v32

## Principio centrale

Il rapporto economico non è più modellato come un unico canone cliente. La fonte principale è il singolo servizio collegato al cliente.

Ogni `client_service` può essere:

- **Ricorrente**: Mensile, Trimestrale, Semestrale o Annuale;
- **Progetto**: pagamento una tantum con propria scadenza.

Ogni servizio può avere prezzo, quantità, data inizio/fine, giorno di scadenza, stato e generazione automatica dei pagamenti.

## Flusso Cliente

`Clienti → Scheda cliente`

La scheda aggrega:

- anagrafica;
- servizi;
- pagamenti e residui;
- preventivi;
- appuntamenti;
- fatture;
- contratti;
- report;
- documenti;
- KPI economici.

Aggiungere/modificare/rimuovere un servizio riallinea i pagamenti e l'MRR.

## Flusso Lead

`CRM Lead → Scheda lead`

La scheda aggrega anagrafica, pipeline, preventivi e appuntamenti. La conversione Lead → Cliente mantiene i collegamenti: preventivi e appuntamenti vengono associati anche al nuovo cliente.

## Flusso Preventivo

Un preventivo può essere intestato a:

1. cliente esistente;
2. lead esistente;
3. nuovo contatto.

Nel terzo caso il salvataggio crea automaticamente una scheda Lead.

Ciclo previsto:

`Bozza → Inviato → Accettato / Rifiutato`

Sono registrate le date di invio, accettazione e rifiuto. Un preventivo accettato collegato a un lead può convertirlo in cliente. Dopo la conversione, **Attiva servizi** crea un `client_service` per ogni voce del preventivo, preservando la natura ricorrente/progetto.

## Pagamenti

`payments.client_service_id` collega una rata al servizio che l'ha generata.

Per i clienti v32:

- una rata = un servizio;
- gli acconti restano collegati alla singola rata;
- Conferma incasso registra solo il residuo;
- servizi sospesi/terminati non lasciano nuove rate aperte;
- i progetti possono generare pagamenti futuri;
- rate pagate o parzialmente pagate vengono conservate come storico.

I clienti legacy continuano a usare `clients.monthly_value` finché non viene configurato almeno un servizio v32.

## Calendario

Frontend: `assets/pages/calendar.js`

Funzioni:

- mese;
- settimana;
- giorno;
- griglia oraria 07:00–21:00;
- eventi sovrapposti affiancati;
- drag & drop desktop;
- collegamento a cliente o lead;
- modifica e cancellazione evento.

## Frontend modulare

- `assets/app.js`: core e pagine generali
- `assets/pages/calendar.js`
- `assets/pages/clients.js`
- `assets/pages/leads.js`
- `assets/pages/payments.js`
- `assets/pages/quotes.js`

Le pagine più sensibili non sono più concentrate nel core.

## Backend rilevante

- `functions/api/clients/[id]/profile.js`
- `functions/api/leads/[id]/profile.js`
- `functions/api/payments/sync.js`
- `functions/api/payments/deposit.js`
- `functions/api/payments/approve.js`
- `functions/api/data/[[path]].js`
- `functions/api/analytics.js`

## Migrazione

Il bootstrap v32 aggiunge in modo compatibile:

- campi economici a `client_services`;
- `client_service_id` a `payments`;
- `lead_id` e lifecycle di accettazione a `quotes`;
- `lead_id` ad `appointments`;
- indirizzo e P.IVA/CF ai lead.

Non vengono cancellati dati esistenti.
