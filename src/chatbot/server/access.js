// What the chatbot is never allowed to expose.
//
// This list is enforced three times, on purpose:
//   1. it is hidden from the schema the AI sees (schemaContext.js),
//   2. the SQL guard rejects any query that names it (sqlGuard.js),
//   3. the chatbot_readonly database role should not be granted it at all (the real lock; see CHATBOT.md).
// To open something up, remove it here AND grant it to the role.

export const BLOCKED_TABLES = [
  'processed_payroll', 'salary_structures', 'payroll_settings',
  'vault_companies', 'vault_company_documents', 'vault_documents', 'vault_individuals',
];

// table -> columns
export const BLOCKED_COLUMNS = {
  users: [
    'password', 'aadhar_no', 'pan_no', 'account_no', 'ifsc_code', 'bank_name', 'branch_name', 'base_salary',
    'aadhar_doc_url', 'pan_doc_url', 'dl_doc_url', 'account_doc_url', 'health_issues', 'driving_licence',
  ],
  employee: ['salary'],
  monthly_attendance: ['salary'],
  monthly_truck_maintenance: ['staff_salary', 'driver_salary_per_truck', 'driver_salary_total'],
  offer_letters: ['monthly_gross_salary'],
  invoices: ['bank_account', 'ifsc'],
};

// Column names blocked on every table, including tables added later
export const BLOCKED_COLUMN_PATTERN = /(^|_)(password|passwd|secret|token|api_?key|otp|cvv)(_|$)/i;

export const isBlockedTable = (table) => BLOCKED_TABLES.includes(table);
export const isBlockedColumn = (table, column) =>
  BLOCKED_COLUMN_PATTERN.test(column) || (BLOCKED_COLUMNS[table] || []).includes(column);

// Every blocked column name (any table): the guard rejects these names wherever they appear in a query
export const ALL_BLOCKED_COLUMN_NAMES = new Set(Object.values(BLOCKED_COLUMNS).flat());

// Tables that have at least one blocked column: "select *" is refused on these
export const TABLES_WITH_BLOCKED_COLUMNS = new Set(Object.keys(BLOCKED_COLUMNS));
