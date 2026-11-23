import {
  boolean,
  date,
  decimal,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

// Todas as entidades usam UUID gerado pela aplicação. Valores monetários usam
// DECIMAL para evitar erros de arredondamento de ponto flutuante.
const id = (name = "id") => varchar(name, { length: 36 }).primaryKey();

export const users = mysqlTable("users", {
  id: id(),
  cpf: varchar("cpf", { length: 11 }).notNull(),
  name: varchar("name", { length: 140 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["admin_general", "manager", "driver"]).notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("users_cpf_uq").on(table.cpf)]);

export const userPermissions = mysqlTable("user_permissions", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  module: varchar("module", { length: 80 }).notNull(),
  canView: boolean("can_view").notNull().default(false),
  canCreate: boolean("can_create").notNull().default(false),
  canUpdate: boolean("can_update").notNull().default(false),
  canDelete: boolean("can_delete").notNull().default(false),
}, (table) => [uniqueIndex("user_permission_module_uq").on(table.userId, table.module)]);

export const userPreferences = mysqlTable("user_preferences", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  preferences: json("preferences").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("user_preferences_user_uq").on(table.userId)]);

export const vehicles = mysqlTable("vehicles", {
  id: id(),
  plate: varchar("plate", { length: 10 }).notNull(),
  model: varchar("model", { length: 120 }).notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("vehicles_plate_uq").on(table.plate)]);

export const drivers = mysqlTable("drivers", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  vehicleId: varchar("vehicle_id", { length: 36 }),
  fuelWithdrawalLimit: decimal("fuel_withdrawal_limit", { precision: 10, scale: 2 }).notNull().default("100.00"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("drivers_user_uq").on(table.userId)]);

export const customers = mysqlTable("customers", {
  id: id(),
  name: varchar("name", { length: 180 }).notNull(),
  contactName: varchar("contact_name", { length: 140 }),
  phone: varchar("phone", { length: 30 }),
  address: text("address"),
  paymentMode: mysqlEnum("payment_mode", ["immediate", "invoiced", "both"]).notNull().default("immediate"),
  creditLimit: decimal("credit_limit", { precision: 12, scale: 2 }),
  active: boolean("active").notNull().default(true),
  pendingRegistration: boolean("pending_registration").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export const customerPrices = mysqlTable("customer_prices", {
  id: id(),
  customerId: varchar("customer_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  price: decimal("price", { precision: 12, scale: 2 }).notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("customer_price_size_uq").on(table.customerId, table.size)]);

export const flavors = mysqlTable("flavors", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  active: boolean("active").notNull().default(true),
}, (table) => [uniqueIndex("flavors_name_uq").on(table.name)]);

export const products = mysqlTable("products", {
  id: id(),
  flavorId: varchar("flavor_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  defaultPrice: decimal("default_price", { precision: 12, scale: 2 }).notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("product_flavor_size_uq").on(table.flavorId, table.size)]);

export const customerShelfTargets = mysqlTable("customer_shelf_targets", {
  id: id(),
  customerId: varchar("customer_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  idealQuantity: int("ideal_quantity").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("shelf_target_customer_size_uq").on(table.customerId, table.size)]);

export const ingredients = mysqlTable("ingredients", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  unit: mysqlEnum("unit", ["g", "kg", "ml", "l", "unit"]).notNull(),
  minimumStock: decimal("minimum_stock", { precision: 12, scale: 3 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("ingredients_name_uq").on(table.name)]);

export const ingredientMovements = mysqlTable("ingredient_movements", {
  id: id(),
  ingredientId: varchar("ingredient_id", { length: 36 }).notNull(),
  movementType: mysqlEnum("movement_type", ["purchase", "production_use", "adjustment", "loss"]).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 3 }).notNull(),
  unitCost: decimal("unit_cost", { precision: 12, scale: 4 }),
  referenceId: varchar("reference_id", { length: 36 }),
  notes: text("notes"),
  createdBy: varchar("created_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("ingredient_movements_ingredient_idx").on(table.ingredientId, table.createdAt)]);

export const recipes = mysqlTable("recipes", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  flavorId: varchar("flavor_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  yieldQuantity: int("yield_quantity").notNull().default(1),
  packagingCost: decimal("packaging_cost", { precision: 12, scale: 4 }).notNull().default("0"),
  gasEnergyCost: decimal("gas_energy_cost", { precision: 12, scale: 4 }).notNull().default("0"),
  laborCost: decimal("labor_cost", { precision: 12, scale: 4 }).notNull().default("0"),
  otherCost: decimal("other_cost", { precision: 12, scale: 4 }).notNull().default("0"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

export const recipeIngredients = mysqlTable("recipe_ingredients", {
  id: id(),
  recipeId: varchar("recipe_id", { length: 36 }).notNull(),
  ingredientId: varchar("ingredient_id", { length: 36 }).notNull(),
  quantity: decimal("quantity", { precision: 12, scale: 3 }).notNull(),
}, (table) => [uniqueIndex("recipe_ingredient_uq").on(table.recipeId, table.ingredientId)]);

export const productionBatches = mysqlTable("production_batches", {
  id: id(),
  batchCode: varchar("batch_code", { length: 50 }).notNull(),
  flavorId: varchar("flavor_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  quantityProduced: int("quantity_produced").notNull(),
  manufacturedAt: date("manufactured_at").notNull(),
  expiresAt: date("expires_at").notNull(),
  totalCost: decimal("total_cost", { precision: 12, scale: 2 }).notNull().default("0"),
  status: mysqlEnum("status", ["available", "closed", "discarded"]).notNull().default("available"),
  createdBy: varchar("created_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("production_batch_code_uq").on(table.batchCode), index("production_batch_expiry_idx").on(table.expiresAt, table.status)]);

// Saldo operacional de bolos é consolidado por tamanho, nunca por sabor.
// Lotes continuam identificados para validade e rastreabilidade.
export const cakeStockMovements = mysqlTable("cake_stock_movements", {
  id: id(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  movementType: mysqlEnum("movement_type", ["production", "return", "dispatch", "sale", "exchange_loss", "discard", "adjustment"]).notNull(),
  quantity: int("quantity").notNull(),
  batchId: varchar("batch_id", { length: 36 }),
  driverId: varchar("driver_id", { length: 36 }),
  referenceId: varchar("reference_id", { length: 36 }),
  notes: text("notes"),
  createdBy: varchar("created_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("cake_stock_size_date_idx").on(table.size, table.createdAt)]);

export const routes = mysqlTable("routes", {
  id: id(),
  name: varchar("name", { length: 140 }).notNull(),
  driverId: varchar("driver_id", { length: 36 }).notNull(),
  active: boolean("active").notNull().default(true),
});

export const routeCustomers = mysqlTable("route_customers", {
  id: id(),
  routeId: varchar("route_id", { length: 36 }).notNull(),
  customerId: varchar("customer_id", { length: 36 }).notNull(),
  position: int("position").notNull().default(0),
}, (table) => [uniqueIndex("route_customer_uq").on(table.routeId, table.customerId)]);

export const dailyDispatches = mysqlTable("daily_dispatches", {
  id: id(),
  driverId: varchar("driver_id", { length: 36 }).notNull(),
  vehicleId: varchar("vehicle_id", { length: 36 }),
  dispatchDate: date("dispatch_date").notNull(),
  smallQuantity: int("small_quantity").notNull().default(0),
  largeQuantity: int("large_quantity").notNull().default(0),
  suggestedSmallQuantity: int("suggested_small_quantity").notNull().default(0),
  suggestedLargeQuantity: int("suggested_large_quantity").notNull().default(0),
  quantityChangeReason: text("quantity_change_reason"),
  quantityEnteredBy: varchar("quantity_entered_by", { length: 36 }).notNull(),
  fuelWithdrawalLimit: decimal("fuel_withdrawal_limit", { precision: 10, scale: 2 }).notNull().default("100.00"),
  status: mysqlEnum("status", ["planned", "dispatched", "returned", "closed"]).notNull().default("planned"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("dispatch_driver_date_idx").on(table.driverId, table.dispatchDate)]);

export const sales = mysqlTable("sales", {
  id: id(),
  driverId: varchar("driver_id", { length: 36 }),
  customerId: varchar("customer_id", { length: 36 }),
  customerNameAtSale: varchar("customer_name_at_sale", { length: 180 }),
  saleDate: timestamp("sale_date").notNull().defaultNow(),
  paymentType: mysqlEnum("payment_type", ["cash", "pix", "invoiced"]).notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  syncStatus: mysqlEnum("sync_status", ["pending", "synced", "conflict"]).notNull().default("synced"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("sales_date_idx").on(table.saleDate), index("sales_customer_idx").on(table.customerId)]);

export const saleItems = mysqlTable("sale_items", {
  id: id(),
  saleId: varchar("sale_id", { length: 36 }).notNull(),
  productId: varchar("product_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  quantity: int("quantity").notNull(),
  unitPrice: decimal("unit_price", { precision: 12, scale: 2 }).notNull(),
  lineTotal: decimal("line_total", { precision: 12, scale: 2 }).notNull(),
});

export const dailyClosings = mysqlTable("daily_closings", {
  id: id(),
  dispatchId: varchar("dispatch_id", { length: 36 }).notNull(),
  driverId: varchar("driver_id", { length: 36 }).notNull(),
  smallExchanged: int("small_exchanged").notNull().default(0),
  largeExchanged: int("large_exchanged").notNull().default(0),
  smallReturned: int("small_returned").notNull().default(0),
  largeReturned: int("large_returned").notNull().default(0),
  cashReceived: decimal("cash_received", { precision: 12, scale: 2 }).notNull().default("0"),
  pixReceived: decimal("pix_received", { precision: 12, scale: 2 }).notNull().default("0"),
  invoicedSales: decimal("invoiced_sales", { precision: 12, scale: 2 }).notNull().default("0"),
  invoicedSaleCount: int("invoiced_sale_count").notNull().default(0),
  grossSalesTotal: decimal("gross_sales_total", { precision: 12, scale: 2 }).notNull().default("0"),
  fuelCashWithdrawalsTotal: decimal("fuel_cash_withdrawals_total", { precision: 10, scale: 2 }).notNull().default("0"),
  fuelSpentTotal: decimal("fuel_spent_total", { precision: 10, scale: 2 }).notNull().default("0"),
  discrepancyReason: text("discrepancy_reason"),
  returnCondition: text("return_condition"),
  submittedAt: timestamp("submitted_at"),
  reviewedBy: varchar("reviewed_by", { length: 36 }),
  reviewedAt: timestamp("reviewed_at"),
  status: mysqlEnum("status", ["draft", "submitted", "approved", "needs_correction"]).notNull().default("draft"),
}, (table) => [uniqueIndex("daily_closing_dispatch_uq").on(table.dispatchId)]);

export const cashAccounts = mysqlTable("cash_accounts", {
  id: id(),
  name: varchar("name", { length: 140 }).notNull(),
  accountType: mysqlEnum("account_type", ["factory", "driver"]).notNull(),
  driverId: varchar("driver_id", { length: 36 }),
  active: boolean("active").notNull().default(true),
});

export const cashSessions = mysqlTable("cash_sessions", {
  id: id(),
  cashAccountId: varchar("cash_account_id", { length: 36 }).notNull(),
  openedBy: varchar("opened_by", { length: 36 }).notNull(),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  openingBalance: decimal("opening_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  closedBy: varchar("closed_by", { length: 36 }),
  closedAt: timestamp("closed_at"),
  closingBalance: decimal("closing_balance", { precision: 12, scale: 2 }),
  status: mysqlEnum("status", ["open", "closed"]).notNull().default("open"),
}, (table) => [index("cash_session_account_status_idx").on(table.cashAccountId, table.status)]);

export const cashMovements = mysqlTable("cash_movements", {
  id: id(),
  cashAccountId: varchar("cash_account_id", { length: 36 }).notNull(),
  sessionId: varchar("session_id", { length: 36 }),
  movementType: mysqlEnum("movement_type", ["entry", "expense", "driver_delivery", "fuel_withdrawal", "adjustment"]).notNull(),
  paymentMethod: mysqlEnum("payment_method", ["cash", "pix", "other"]).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  description: text("description").notNull(),
  referenceId: varchar("reference_id", { length: 36 }),
  createdBy: varchar("created_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("cash_movements_account_date_idx").on(table.cashAccountId, table.createdAt)]);

export const receivables = mysqlTable("receivables", {
  id: id(),
  customerId: varchar("customer_id", { length: 36 }).notNull(),
  saleId: varchar("sale_id", { length: 36 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paidAmount: decimal("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  dueDate: date("due_date").notNull(),
  status: mysqlEnum("status", ["open", "partial", "paid", "overdue"]).notNull().default("open"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("receivables_customer_due_idx").on(table.customerId, table.dueDate)]);

export const receivablePayments = mysqlTable("receivable_payments", {
  id: id(),
  receivableId: varchar("receivable_id", { length: 36 }).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  paymentMethod: mysqlEnum("payment_method", ["cash", "pix", "other"]).notNull(),
  receivedBy: varchar("received_by", { length: 36 }).notNull(),
  paidAt: timestamp("paid_at").notNull().defaultNow(),
});

export const messages = mysqlTable("messages", {
  id: id(),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body").notNull(),
  priority: mysqlEnum("priority", ["normal", "urgent"]).notNull().default("normal"),
  targetDriverId: varchar("target_driver_id", { length: 36 }),
  createdBy: varchar("created_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
});

export const messageReads = mysqlTable("message_reads", {
  id: id(),
  messageId: varchar("message_id", { length: 36 }).notNull(),
  driverId: varchar("driver_id", { length: 36 }).notNull(),
  readAt: timestamp("read_at").notNull().defaultNow(),
}, (table) => [uniqueIndex("message_driver_read_uq").on(table.messageId, table.driverId)]);

export const auditLogs = mysqlTable("audit_logs", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  entity: varchar("entity", { length: 100 }).notNull(),
  entityId: varchar("entity_id", { length: 36 }),
  before: json("before").$type<Record<string, unknown> | null>(),
  after: json("after").$type<Record<string, unknown> | null>(),
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("audit_entity_date_idx").on(table.entity, table.entityId, table.createdAt)]);

export const offlineSyncEvents = mysqlTable("offline_sync_events", {
  id: id(),
  userId: varchar("user_id", { length: 36 }).notNull(),
  clientEventId: varchar("client_event_id", { length: 80 }).notNull(),
  eventType: varchar("event_type", { length: 80 }).notNull(),
  payload: json("payload").$type<Record<string, unknown>>().notNull(),
  status: mysqlEnum("status", ["pending", "synced", "conflict"]).notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  syncedAt: timestamp("synced_at"),
}, (table) => [uniqueIndex("offline_event_idempotency_uq").on(table.userId, table.clientEventId)]);

export const systemSettings = mysqlTable("system_settings", {
  id: id(),
  settingKey: varchar("setting_key", { length: 120 }).notNull(),
  settingValue: json("setting_value").$type<unknown>().notNull(),
  updatedBy: varchar("updated_by", { length: 36 }).notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
}, (table) => [uniqueIndex("system_settings_key_uq").on(table.settingKey)]);

// Valores iniciais de sabores serão inseridos por seed idempotente:
// Mesclado, Abacaxi, Laranja, Goiabada, Fubá, Tradicional e Formigueiro.


// Conferência administrativa das devoluções: o relato do motorista não libera
// automaticamente os bolos para o estoque. A validade original do lote é mantida.
export const returnReviews = mysqlTable("return_reviews", {
  id: id(),
  closingId: varchar("closing_id", { length: 36 }).notNull(),
  size: mysqlEnum("size", ["small", "large"]).notNull(),
  quantity: int("quantity").notNull(),
  condition: mysqlEnum("condition", ["good", "damaged", "expired", "other"]).notNull(),
  driverNotes: text("driver_notes"),
  disposition: mysqlEnum("disposition", ["pending", "approved_for_stock", "discarded"]).notNull().default("pending"),
  reviewedBy: varchar("reviewed_by", { length: 36 }),
  reviewNotes: text("review_notes"),
  reviewedAt: timestamp("reviewed_at"),
  originalBatchId: varchar("original_batch_id", { length: 36 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("return_review_closing_idx").on(table.closingId, table.size, table.disposition)]);

// Cobertura de rota exige autorização explícita da administração e mantém
// o motorista titular e o substituto identificados para auditoria.
export const routeCoverages = mysqlTable("route_coverages", {
  id: id(),
  routeId: varchar("route_id", { length: 36 }).notNull(),
  originalDriverId: varchar("original_driver_id", { length: 36 }).notNull(),
  coveringDriverId: varchar("covering_driver_id", { length: 36 }).notNull(),
  authorizedBy: varchar("authorized_by", { length: 36 }).notNull(),
  coverageDate: date("coverage_date").notNull(),
  reason: text("reason").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("route_coverage_date_idx").on(table.coverageDate, table.routeId)]);

// Retiradas de dinheiro do caixa da própria rota para abastecimento.
// O limite padrão é R$ 100,00; não representa pagamento da empresa.
export const fuelCashWithdrawals = mysqlTable("fuel_cash_withdrawals", {
  id: id(),
  dispatchId: varchar("dispatch_id", { length: 36 }).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  withdrawnAt: timestamp("withdrawn_at").notNull().defaultNow(),
  notes: text("notes"),
  recordedBy: varchar("recorded_by", { length: 36 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("fuel_withdrawals_dispatch_idx").on(table.dispatchId, table.withdrawnAt)]);

// Cada abastecimento é informado pelo motorista, vinculado à retirada quando aplicável e conferido por comprovante.
export const fuelReceipts = mysqlTable("fuel_receipts", {
  id: id(),
  dispatchId: varchar("dispatch_id", { length: 36 }).notNull(),
  withdrawalId: varchar("withdrawal_id", { length: 36 }),
  receiptNumber: varchar("receipt_number", { length: 100 }),
  liters: decimal("liters", { precision: 10, scale: 3 }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  fueledAt: timestamp("fueled_at").notNull(),
  notes: text("notes"),
  reviewedBy: varchar("reviewed_by", { length: 36 }),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [index("fuel_receipts_dispatch_idx").on(table.dispatchId, table.fueledAt)]);
