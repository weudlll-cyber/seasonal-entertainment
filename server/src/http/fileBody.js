// ============================================================
// File:        fileBody.js
// Path:        server/src/http/fileBody.js
// Project:     Seasonal Entertainment
// Description: The one test for "this value is an uploaded file": only a Buffer is. A request body
//              the parser did not make a Buffer (no body, a string, an array) is no file, and
//              nothing may take its length or pass it on.
// ============================================================

export function isFileBody(value) {
  return typeof value !== 'string' && !Array.isArray(value) && Buffer.isBuffer(value);
}
