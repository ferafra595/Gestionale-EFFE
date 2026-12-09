async function columns(db, table){
  const r=await db.prepare(`PRAGMA table_info(${table})`).all();
  return new Set((r.results||[]).map(x=>String(x.name)));
}
async function addMissing(db, table, definitions){
  const have=await columns(db,table);
  const done=[];
  for(const [name,definition] of definitions){
    if(have.has(name)) continue;
    await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`).run();
    done.push(`${table}.${name}`);
  }
  return done;
}
export async function onRequestPost({env}){
  const db=env.DB;
  if(!db)return Response.json({error:'Binding D1 DB mancante'},{status:500});
  try{
    const added=[];
    added.push(...await addMissing(db,'clients',[
      ['auto_billing','INTEGER DEFAULT 1'],['billing_day','INTEGER DEFAULT 30'],
      ['start_date','TEXT'],['end_date','TEXT'],
      ['package_start_date','TEXT'],['package_end_date','TEXT'],
      ['created_at','TEXT'],['updated_at','TEXT']
    ]));
    added.push(...await addMissing(db,'leads', [['converted_client_id','INTEGER'],['address','TEXT'],['vat','TEXT']]));
    added.push(...await addMissing(db,'payments', [['period','TEXT'],['auto_generated','INTEGER DEFAULT 0'],['client_service_id','INTEGER']]));
    added.push(...await addMissing(db,'transactions', [['client_id','INTEGER'],['payment_id','INTEGER'],['payment_receipt_id','INTEGER'],['subscription_id','INTEGER'],['subscription_period','TEXT'],['freelancer_payment_id','INTEGER'],['auto_generated','INTEGER DEFAULT 0']]));
    added.push(...await addMissing(db,'reports', [['social_results_json','TEXT']]));
    added.push(...await addMissing(db,'subscriptions', [['start_date','TEXT'],['closed_date','TEXT'],['auto_expense','INTEGER DEFAULT 1']]));
    added.push(...await addMissing(db,'client_services', [
      ['billing_type','TEXT'],['recurrence','TEXT'],['start_date','TEXT'],['end_date','TEXT'],
      ['due_date','TEXT'],['billing_day','INTEGER'],['auto_billing','INTEGER'],['status','TEXT'],['billing_restart_date','TEXT'],
      ['created_at','TEXT'],['updated_at','TEXT']
    ]));
    added.push(...await addMissing(db,'quotes', [['quote_number','TEXT'],['template',"TEXT DEFAULT 'premium'"],['client_snapshot_json','TEXT'],['totals_json','TEXT'],['notes','TEXT'],['lead_id','INTEGER'],['sent_at','TEXT'],['accepted_at','TEXT'],['rejected_at','TEXT'],['acceptance_notes','TEXT']]));

    // Migrazione morbida: conserva i dati vecchi solo se i nuovi campi sono vuoti.
    await db.prepare(`UPDATE clients SET package_start_date=start_date WHERE package_start_date IS NULL AND start_date IS NOT NULL`).run();
    await db.prepare(`UPDATE clients SET package_end_date=end_date WHERE package_end_date IS NULL AND end_date IS NOT NULL`).run();
    await db.prepare(`UPDATE clients SET auto_billing=1 WHERE auto_billing IS NULL`).run();
    await db.prepare(`UPDATE clients SET billing_day=30 WHERE billing_day IS NULL OR billing_day<1 OR billing_day>31`).run();
    await db.prepare(`UPDATE subscriptions SET start_date=COALESCE(start_date,renewal_date,date(created_at)) WHERE start_date IS NULL`).run();
    await db.prepare(`UPDATE subscriptions SET auto_expense=1 WHERE auto_expense IS NULL`).run();
    await db.prepare(`UPDATE clients SET package_start_date=COALESCE(package_start_date,start_date),package_end_date=COALESCE(package_end_date,end_date),created_at=COALESCE(created_at,CURRENT_TIMESTAMP),updated_at=COALESCE(updated_at,CURRENT_TIMESTAMP)`).run();
    await db.prepare(`UPDATE client_services SET created_at=COALESCE(created_at,CURRENT_TIMESTAMP),updated_at=COALESCE(updated_at,CURRENT_TIMESTAMP)`).run();

    await db.prepare(`CREATE TABLE IF NOT EXISTS payment_receipts(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      receipt_date TEXT NOT NULL,
      method TEXT,
      notes TEXT,
      kind TEXT DEFAULT 'Acconto',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(payment_id) REFERENCES payments(id) ON DELETE CASCADE
    )`).run();

    await db.prepare(`CREATE TABLE IF NOT EXISTS freelance_payments(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      freelancer_name TEXT NOT NULL,
      client_id INTEGER,
      client_service_id INTEGER,
      date TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      method TEXT,
      description TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(client_id) REFERENCES clients(id) ON DELETE SET NULL,
      FOREIGN KEY(client_service_id) REFERENCES client_services(id) ON DELETE SET NULL
    )`).run();

    await db.prepare(`CREATE TABLE IF NOT EXISTS appointments(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      title TEXT NOT NULL,
      appointment_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      type TEXT,
      status TEXT DEFAULT 'Confermato',
      location TEXT,
      phone TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(client_id) REFERENCES clients(id) ON DELETE SET NULL
    )`).run();
    added.push(...await addMissing(db,'appointments', [['lead_id','INTEGER']]));

    const indexes=[
      `CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status)`,
      `CREATE INDEX IF NOT EXISTS idx_clients_package_dates ON clients(package_start_date,package_end_date)`,
      `CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage)`,
      `CREATE INDEX IF NOT EXISTS idx_client_services_client_v10 ON client_services(client_id)`,
      `CREATE INDEX IF NOT EXISTS idx_payments_client_period_status ON payments(client_id,period,status)`,
      `CREATE INDEX IF NOT EXISTS idx_transactions_client_date ON transactions(client_id,date)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_payment ON transactions(payment_id) WHERE payment_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_payment_receipt ON transactions(payment_receipt_id) WHERE payment_receipt_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_freelancer_payment ON transactions(freelancer_payment_id) WHERE freelancer_payment_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_payment_receipts_payment ON payment_receipts(payment_id,receipt_date)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_subscription_period ON transactions(subscription_id,subscription_period) WHERE subscription_id IS NOT NULL AND auto_generated=1`,
      `CREATE INDEX IF NOT EXISTS idx_subscriptions_status_start ON subscriptions(status,start_date)`,
      `CREATE INDEX IF NOT EXISTS idx_appointments_date_time ON appointments(appointment_date,start_time)`,
      `CREATE INDEX IF NOT EXISTS idx_appointments_client ON appointments(client_id)`,
      `CREATE INDEX IF NOT EXISTS idx_freelance_payments_client_date ON freelance_payments(client_id,date)`,
      `CREATE INDEX IF NOT EXISTS idx_freelance_payments_service ON freelance_payments(client_service_id)`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_quotes_number ON quotes(quote_number) WHERE quote_number IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_quotes_client_status ON quotes(client_id,status)`,
      `CREATE INDEX IF NOT EXISTS idx_client_services_billing ON client_services(client_id,billing_type,status,start_date,end_date)`,
      `CREATE INDEX IF NOT EXISTS idx_payments_client_service_period ON payments(client_service_id,period)`,
      `CREATE INDEX IF NOT EXISTS idx_quotes_lead_status ON quotes(lead_id,status)`,
      `CREATE INDEX IF NOT EXISTS idx_appointments_lead ON appointments(lead_id)`
    ];
    for(const sql of indexes)await db.prepare(sql).run();
    return Response.json({ok:true,added});
  }catch(e){
    return Response.json({error:`Bootstrap database: ${e.message||e}`},{status:500});
  }
}
