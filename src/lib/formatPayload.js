// src/lib/formatPayload.js
//
// The one place a structured written format's settings become the object that is saved.
// Pure on purpose: no Supabase client and no React, so the save path can be unit-tested
// instead of only being parsed by a bundler.

import { parseFormatOptions, validateFormatOptions } from "./writtenFormats.js";

// -> { options } for the payload, or { error } for the admin to read.
export function structuredFormatOptions(format, formatOptionsJson, { maxMarks = 0 } = {}) {
  const parsed = parseFormatOptions(formatOptionsJson);
  if (parsed.error) return { error: parsed.error };
  const checked = validateFormatOptions(format, parsed.value, { maxMarks });
  if (!checked.ok) return { error: checked.error };
  return { options: { type: format, ...checked.value } };
}
