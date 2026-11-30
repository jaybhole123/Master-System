// The only SQL functions AI-written queries may call. Everything else is rejected by sqlGuard.js (an allowlist: a function
// that is added to the database or an extension later is blocked by default). The same list is shown to the AI in the prompt.
export const ALLOWED_FUNCTIONS = [
  // aggregates
  'count', 'sum', 'avg', 'min', 'max', 'string_agg', 'array_agg', 'bool_and', 'bool_or', 'every', 'json_agg', 'jsonb_agg',
  // numbers
  'round', 'ceil', 'ceiling', 'floor', 'abs', 'trunc', 'mod', 'power', 'sqrt', 'sign', 'greatest', 'least', 'coalesce', 'nullif',
  // text
  'lower', 'upper', 'initcap', 'length', 'char_length', 'character_length', 'trim', 'ltrim', 'rtrim', 'btrim', 'substr',
  'substring', 'left', 'right', 'replace', 'concat', 'concat_ws', 'split_part', 'strpos', 'position', 'lpad', 'rpad', 'reverse',
  'regexp_replace', 'array_to_string',
  // dates
  'now', 'date_trunc', 'date_part', 'extract', 'age', 'to_char', 'to_date', 'to_timestamp', 'to_number', 'make_date',
  // windows
  'row_number', 'rank', 'dense_rank', 'percent_rank', 'cume_dist', 'ntile', 'lag', 'lead', 'first_value', 'last_value', 'nth_value',
  // sets / arrays / json built from explicit values
  'generate_series', 'unnest', 'array_length', 'cardinality', 'json_build_object', 'jsonb_build_object', 'json_build_array', 'jsonb_build_array',
];

export const ALLOWED_FUNCTION_SET = new Set(ALLOWED_FUNCTIONS);
