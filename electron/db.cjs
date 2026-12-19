const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const initSqlJs = require("sql.js");

const SCHEMA_VERSION = 1;

const MIGRATIONS = [
  (db) => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        data_json TEXT NOT NULL
      );
      CREATE TABLE units (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        default_rent REAL NOT NULL,
        notes TEXT NOT NULL,
        archived INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE tenants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        unit_id TEXT REFERENCES units(id) ON DELETE RESTRICT,
        contact TEXT NOT NULL,
        move_in_date TEXT NOT NULL,
        move_out_date TEXT,
        monthly_rent REAL NOT NULL,
        electric_rate REAL NOT NULL,
        water_rate REAL NOT NULL,
        deposit REAL NOT NULL,
        notes TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE bills (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
        unit_id TEXT REFERENCES units(id) ON DELETE RESTRICT,
        tenant_name TEXT NOT NULL,
        unit_name TEXT NOT NULL,
        period_from TEXT NOT NULL,
        period_to TEXT NOT NULL,
        elec_prev REAL NOT NULL,
        elec_curr REAL NOT NULL,
        elec_rate REAL NOT NULL,
        water_prev REAL NOT NULL,
        water_curr REAL NOT NULL,
        water_rate REAL NOT NULL,
        rent REAL NOT NULL,
        round_utilities INTEGER NOT NULL,
        elec_charge REAL NOT NULL,
        water_charge REAL NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL,
        paid_date TEXT,
        issued_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE bill_charges (
        id TEXT PRIMARY KEY,
        bill_id TEXT NOT NULL REFERENCES bills(id) ON DELETE RESTRICT,
        description TEXT NOT NULL,
        amount REAL NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE expenses (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        category TEXT NOT NULL,
        unit_id TEXT REFERENCES units(id) ON DELETE RESTRICT,
        description TEXT NOT NULL,
        amount REAL NOT NULL,
        sort_order INTEGER NOT NULL
      );
      CREATE INDEX bills_tenant_idx ON bills(tenant_id);
      CREATE INDEX bills_period_idx ON bills(period_from, period_to);
      CREATE INDEX bills_status_idx ON bills(status);
      CREATE INDEX expenses_date_idx ON expenses(date);
    `);
    db.run("INSERT INTO meta (key, value) VALUES ('data_saved', '0')");
  },
];

function assertObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
}

function assertString(value, label) {
  if (typeof value !== "string") throw new TypeError(`${label} must be a string.`);
}

function assertNullableString(value, label) {
  if (value !== null) assertString(value, label);
}

function assertNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
}

function assertBoolean(value, label) {
  if (typeof value !== "boolean") throw new TypeError(`${label} must be a boolean.`);
}

function validateRecordIds(records, label) {
  if (!Array.isArray(records)) throw new TypeError(`AppData.${label} must be an array.`);
  const ids = new Set();
  records.forEach((record, index) => {
    const itemLabel = `AppData.${label}[${index}]`;
    assertObject(record, itemLabel);
    assertString(record.id, `${itemLabel}.id`);
    if (ids.has(record.id)) throw new TypeError(`${itemLabel}.id must be unique.`);
    ids.add(record.id);
  });
}

function validateAppData(data) {
  assertObject(data, "AppData");
  if (data.version !== 1) throw new TypeError("AppData.version must be 1.");
  for (const key of ["units", "tenants", "bills", "expenses"]) {
    validateRecordIds(data[key], key);
  }

  data.units.forEach((unit, index) => {
    const label = `AppData.units[${index}]`;
    assertString(unit.name, `${label}.name`);
    assertNumber(unit.defaultRent, `${label}.defaultRent`);
    assertString(unit.notes, `${label}.notes`);
    assertBoolean(unit.archived, `${label}.archived`);
    assertString(unit.createdAt, `${label}.createdAt`);
  });

  data.tenants.forEach((tenant, index) => {
    const label = `AppData.tenants[${index}]`;
    assertString(tenant.name, `${label}.name`);
    assertNullableString(tenant.unitId, `${label}.unitId`);
    assertString(tenant.contact, `${label}.contact`);
    assertString(tenant.moveInDate, `${label}.moveInDate`);
    assertNullableString(tenant.moveOutDate, `${label}.moveOutDate`);
    assertNumber(tenant.monthlyRent, `${label}.monthlyRent`);
    assertNumber(tenant.electricRate, `${label}.electricRate`);
    assertNumber(tenant.waterRate, `${label}.waterRate`);
    assertNumber(tenant.deposit, `${label}.deposit`);
    assertString(tenant.notes, `${label}.notes`);
    if (!["active", "moved_out"].includes(tenant.status)) {
      throw new TypeError(`${label}.status must be "active" or "moved_out".`);
    }
    assertString(tenant.createdAt, `${label}.createdAt`);
  });

  data.bills.forEach((bill, index) => {
    const label = `AppData.bills[${index}]`;
    assertString(bill.tenantId, `${label}.tenantId`);
    assertNullableString(bill.unitId, `${label}.unitId`);
    for (const key of [
      "tenantName",
      "unitName",
      "periodFrom",
      "periodTo",
      "issuedDate",
      "createdAt",
    ]) {
      assertString(bill[key], `${label}.${key}`);
    }
    for (const key of [
      "elecPrev",
      "elecCurr",
      "elecRate",
      "waterPrev",
      "waterCurr",
      "waterRate",
      "rent",
      "elecCharge",
      "waterCharge",
      "total",
    ]) {
      assertNumber(bill[key], `${label}.${key}`);
    }
    if (!Array.isArray(bill.extras)) throw new TypeError(`${label}.extras must be an array.`);
    bill.extras.forEach((charge, chargeIndex) => {
      const chargeLabel = `${label}.extras[${chargeIndex}]`;
      assertObject(charge, chargeLabel);
      assertString(charge.id, `${chargeLabel}.id`);
      assertString(charge.description, `${chargeLabel}.description`);
      assertNumber(charge.amount, `${chargeLabel}.amount`);
    });
    assertBoolean(bill.roundUtilities, `${label}.roundUtilities`);
    if (!["paid", "unpaid"].includes(bill.status)) {
      throw new TypeError(`${label}.status must be "paid" or "unpaid".`);
    }
    assertNullableString(bill.paidDate, `${label}.paidDate`);
  });

  data.expenses.forEach((expense, index) => {
    const label = `AppData.expenses[${index}]`;
    assertString(expense.date, `${label}.date`);
    assertString(expense.category, `${label}.category`);
    assertNullableString(expense.unitId, `${label}.unitId`);
    assertString(expense.description, `${label}.description`);
    assertNumber(expense.amount, `${label}.amount`);
  });

  assertObject(data.settings, "AppData.settings");
  assertString(data.settings.businessName, "AppData.settings.businessName");
  assertNumber(data.settings.defaultElectricRate, "AppData.settings.defaultElectricRate");
  assertNumber(data.settings.defaultWaterRate, "AppData.settings.defaultWaterRate");
  assertString(data.settings.password, "AppData.settings.password");
  assertNullableString(data.settings.lastBackupAt, "AppData.settings.lastBackupAt");
  assertBoolean(data.settings.isSample, "AppData.settings.isSample");
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

function runStatement(db, sql, values) {
  const statement = db.prepare(sql);
  try {
    statement.run(values);
  } finally {
    statement.free();
  }
}

function getRows(db, sql) {
  const statement = db.prepare(sql);
  const rows = [];
  try {
    while (statement.step()) rows.push(statement.getAsObject());
  } finally {
    statement.free();
  }
  return rows;
}

function upsertRecords(db, table, rows, columns, valuesFor) {
  const names = ["id", ...columns];
  const placeholders = names.map(() => "?").join(", ");
  const updates = columns.map((column) => `${column} = excluded.${column}`).join(", ");
  const statement = db.prepare(
    `INSERT INTO ${table} (${names.join(", ")}) VALUES (${placeholders}) ` +
      `ON CONFLICT(id) DO UPDATE SET ${updates}`,
  );
  try {
    rows.forEach((row, index) => statement.run([row.id, ...valuesFor(row, index)]));
  } finally {
    statement.free();
  }
}

function removeMissing(db, table, ids) {
  const keep = new Set(ids);
  const statement = db.prepare(`SELECT id FROM ${table}`);
  const remove = [];
  try {
    while (statement.step()) {
      const id = statement.getAsObject().id;
      if (!keep.has(id)) remove.push(id);
    }
  } finally {
    statement.free();
  }
  for (const id of remove) runStatement(db, `DELETE FROM ${table} WHERE id = ?`, [id]);
}

function readData(db) {
  const saved = getRows(db, "SELECT value FROM meta WHERE key = 'data_saved'")[0]?.value;
  if (saved !== "1") return null;

  const settingsRow = getRows(db, "SELECT data_json FROM settings WHERE id = 1")[0];
  if (!settingsRow) throw new Error("The database is marked saved but has no settings.");
  const units = getRows(db, "SELECT * FROM units ORDER BY sort_order").map((row) => ({
    id: row.id,
    name: row.name,
    defaultRent: row.default_rent,
    notes: row.notes,
    archived: row.archived === 1,
    createdAt: row.created_at,
  }));
  const tenants = getRows(db, "SELECT * FROM tenants ORDER BY sort_order").map((row) => ({
    id: row.id,
    name: row.name,
    unitId: row.unit_id,
    contact: row.contact,
    moveInDate: row.move_in_date,
    moveOutDate: row.move_out_date,
    monthlyRent: row.monthly_rent,
    electricRate: row.electric_rate,
    waterRate: row.water_rate,
    deposit: row.deposit,
    notes: row.notes,
    status: row.status,
    createdAt: row.created_at,
  }));
  const charges = new Map();
  for (const row of getRows(db, "SELECT * FROM bill_charges ORDER BY sort_order")) {
    const lines = charges.get(row.bill_id) ?? [];
    lines.push({ id: row.id, description: row.description, amount: row.amount });
    charges.set(row.bill_id, lines);
  }
  const bills = getRows(db, "SELECT * FROM bills ORDER BY sort_order").map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    unitId: row.unit_id,
    tenantName: row.tenant_name,
    unitName: row.unit_name,
    periodFrom: row.period_from,
    periodTo: row.period_to,
    elecPrev: row.elec_prev,
    elecCurr: row.elec_curr,
    elecRate: row.elec_rate,
    waterPrev: row.water_prev,
    waterCurr: row.water_curr,
    waterRate: row.water_rate,
    rent: row.rent,
    extras: charges.get(row.id) ?? [],
    roundUtilities: row.round_utilities === 1,
    elecCharge: row.elec_charge,
    waterCharge: row.water_charge,
    total: row.total,
    status: row.status,
    paidDate: row.paid_date,
    issuedDate: row.issued_date,
    createdAt: row.created_at,
  }));
  const expenses = getRows(db, "SELECT * FROM expenses ORDER BY sort_order").map((row) => ({
    id: row.id,
    date: row.date,
    category: row.category,
    unitId: row.unit_id,
    description: row.description,
    amount: row.amount,
  }));

  return {
    version: 1,
    units,
    tenants,
    bills,
    expenses,
    settings: JSON.parse(settingsRow.data_json),
  };
}

function writeData(db, data) {
  runStatement(db, "INSERT INTO settings (id, data_json) VALUES (1, ?) " +
    "ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json", [
    JSON.stringify(data.settings),
  ]);
  upsertRecords(db, "units", data.units, [
    "name",
    "default_rent",
    "notes",
    "archived",
    "created_at",
    "sort_order",
  ], (unit, index) => [
    unit.name,
    unit.defaultRent,
    unit.notes,
    unit.archived ? 1 : 0,
    unit.createdAt,
    index,
  ]);
  upsertRecords(db, "tenants", data.tenants, [
    "name",
    "unit_id",
    "contact",
    "move_in_date",
    "move_out_date",
    "monthly_rent",
    "electric_rate",
    "water_rate",
    "deposit",
    "notes",
    "status",
    "created_at",
    "sort_order",
  ], (tenant, index) => [
    tenant.name,
    tenant.unitId,
    tenant.contact,
    tenant.moveInDate,
    tenant.moveOutDate,
    tenant.monthlyRent,
    tenant.electricRate,
    tenant.waterRate,
    tenant.deposit,
    tenant.notes,
    tenant.status,
    tenant.createdAt,
    index,
  ]);
  upsertRecords(db, "bills", data.bills, [
    "tenant_id",
    "unit_id",
    "tenant_name",
    "unit_name",
    "period_from",
    "period_to",
    "elec_prev",
    "elec_curr",
    "elec_rate",
    "water_prev",
    "water_curr",
    "water_rate",
    "rent",
    "round_utilities",
    "elec_charge",
    "water_charge",
    "total",
    "status",
    "paid_date",
    "issued_date",
    "created_at",
    "sort_order",
  ], (bill, index) => [
    bill.tenantId,
    bill.unitId,
    bill.tenantName,
    bill.unitName,
    bill.periodFrom,
    bill.periodTo,
    bill.elecPrev,
    bill.elecCurr,
    bill.elecRate,
    bill.waterPrev,
    bill.waterCurr,
    bill.waterRate,
    bill.rent,
    bill.roundUtilities ? 1 : 0,
    bill.elecCharge,
    bill.waterCharge,
    bill.total,
    bill.status,
    bill.paidDate,
    bill.issuedDate,
    bill.createdAt,
    index,
  ]);

  db.exec("DELETE FROM bill_charges");
  const chargeStatement = db.prepare(
    "INSERT INTO bill_charges (id, bill_id, description, amount, sort_order) VALUES (?, ?, ?, ?, ?)",
  );
  try {
    let order = 0;
    for (const bill of data.bills) {
      for (const charge of bill.extras) {
        chargeStatement.run([charge.id, bill.id, charge.description, charge.amount, order]);
        order += 1;
      }
    }
  } finally {
    chargeStatement.free();
  }

  upsertRecords(db, "expenses", data.expenses, [
    "date",
    "category",
    "unit_id",
    "description",
    "amount",
    "sort_order",
  ], (expense, index) => [
    expense.date,
    expense.category,
    expense.unitId,
    expense.description,
    expense.amount,
    index,
  ]);

  removeMissing(db, "expenses", data.expenses.map((expense) => expense.id));
  removeMissing(db, "bills", data.bills.map((bill) => bill.id));
  removeMissing(db, "tenants", data.tenants.map((tenant) => tenant.id));
  removeMissing(db, "units", data.units.map((unit) => unit.id));
  runStatement(db, "UPDATE meta SET value = '1' WHERE key = 'data_saved'", []);
}

async function writeAtomically(filePath, bytes) {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.tmp-${process.pid}-${crypto.randomBytes(8).toString("hex")}`;
  try {
    await fs.promises.writeFile(temporaryPath, Buffer.from(bytes), { flag: "wx" });
    await fs.promises.rename(temporaryPath, filePath);
  } catch (error) {
    try {
      await fs.promises.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") throw cleanupError;
    }
    throw error;
  }
}

function integrityIsOk(db) {
  const result = db.exec("PRAGMA integrity_check");
  return result.length === 1 && result[0].values.length === 1 && result[0].values[0][0] === "ok";
}

function quarantinedPath(filePath) {
  const directory = path.dirname(filePath);
  const extension = path.extname(filePath);
  const stem = path.basename(filePath, extension);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  let candidate = path.join(directory, `${stem}.corrupt-${timestamp}${extension}`);
  let suffix = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(directory, `${stem}.corrupt-${timestamp}-${suffix}${extension}`);
    suffix += 1;
  }
  return candidate;
}

function enableForeignKeys(db) {
  db.exec("PRAGMA foreign_keys = ON");
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);
  const versionRow = getRows(db, "SELECT value FROM meta WHERE key = 'schema_version'")[0];
  let version = versionRow ? Number(versionRow.value) : 0;
  if (!Number.isInteger(version) || version < 0 || version > SCHEMA_VERSION) {
    throw new Error(`Unsupported database schema version: ${versionRow?.value ?? "unknown"}.`);
  }
  let changed = false;
  while (version < SCHEMA_VERSION) {
    db.exec("BEGIN TRANSACTION");
    try {
      MIGRATIONS[version](db);
      version += 1;
      runStatement(
        db,
        "INSERT INTO meta (key, value) VALUES ('schema_version', ?) " +
          "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [String(version)],
      );
      db.exec("COMMIT");
      changed = true;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return changed;
}

function getWasmPath(fileName) {
  const resolvedPath = require.resolve(`sql.js/dist/${fileName}`);
  const unpackedPath = resolvedPath.replace(/app\.asar([\\/])/, "app.asar.unpacked$1");
  return fs.existsSync(unpackedPath) ? unpackedPath : resolvedPath;
}

async function openDatabase(filePath) {
  if (typeof filePath !== "string" || filePath.length === 0) {
    throw new TypeError("A database file path is required.");
  }

  const SQL = await initSqlJs({ locateFile: getWasmPath });
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true });
  let bytes = null;
  try {
    bytes = await fs.promises.readFile(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  let db;
  let recoveredFrom = null;
  if (bytes) {
    try {
      if (bytes.length === 0) throw new Error("The SQLite file is empty.");
      db = new SQL.Database(new Uint8Array(bytes));
      if (!integrityIsOk(db)) throw new Error("SQLite integrity check failed.");
    } catch {
      if (db) db.close();
      recoveredFrom = quarantinedPath(filePath);
      await fs.promises.rename(filePath, recoveredFrom);
      db = new SQL.Database();
      bytes = null;
    }
  } else {
    db = new SQL.Database();
  }

  enableForeignKeys(db);
  const migrated = migrate(db);
  let persistedBytes = bytes ? Buffer.from(bytes) : null;
  if (migrated || !persistedBytes) {
    const exported = db.export();
    await writeAtomically(filePath, exported);
    persistedBytes = Buffer.from(exported);
  }

  let writeQueue = Promise.resolve();
  let closed = false;

  function enqueueWrite(operation) {
    if (closed) return Promise.reject(new Error("The database is closed."));
    const pending = writeQueue.then(operation, operation);
    writeQueue = pending.catch(() => {});
    return pending;
  }

  async function load() {
    await writeQueue;
    if (closed) throw new Error("The database is closed.");
    return readData(db);
  }

  function save(data) {
    validateAppData(data);
    return enqueueWrite(async () => {
      const current = readData(db);
      if (current && stableStringify(current) === stableStringify(data)) return;

      let transactionOpen = false;
      try {
        db.exec("BEGIN TRANSACTION");
        transactionOpen = true;
        writeData(db, data);
        db.exec("COMMIT");
        transactionOpen = false;
        const exported = db.export();
        await writeAtomically(filePath, exported);
        persistedBytes = Buffer.from(exported);
      } catch (error) {
        if (transactionOpen) {
          db.exec("ROLLBACK");
        } else if (persistedBytes) {
          db.close();
          db = new SQL.Database(new Uint8Array(persistedBytes));
          enableForeignKeys(db);
        }
        throw error;
      }
    });
  }

  async function flush() {
    await writeQueue;
  }

  async function close() {
    if (closed) return;
    await flush();
    db.close();
    closed = true;
  }

  return {
    load,
    save,
    getPath: () => filePath,
    flush,
    close,
    recoveredFrom,
  };
}

module.exports = { openDatabase, validateAppData };
