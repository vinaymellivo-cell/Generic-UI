import { SPEC_VERSION } from '../model/types.js';

export function serializeUniversalMessage(message) {
  return JSON.stringify(message);
}

export function deserializeUniversalMessage(jsonString) {
  const parsed =
    typeof jsonString === 'string' ? JSON.parse(jsonString) : jsonString;
  if (
    !parsed ||
    ![SPEC_VERSION, '1.1.0'].includes(parsed.specVersion) ||
    !Array.isArray(parsed.blocks)
  ) {
    throw new Error('Invalid UniversalMessage contract');
  }
  return parsed;
}
