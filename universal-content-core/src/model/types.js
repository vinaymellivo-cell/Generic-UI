export const SPEC_VERSION = '1.0.0';

export function createPayload({
  kind = 'inline',
  data = undefined,
  uri = undefined,
  streamId = undefined,
} = {}) {
  return {
    kind,
    ...(data !== undefined ? { data } : {}),
    ...(uri ? { uri } : {}),
    ...(streamId ? { streamId } : {}),
  };
}

export function createContentBlock({
  id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  order = 0,
  category = 'unknown',
  type = 'unknown',
  format = undefined,
  mimeType = 'application/octet-stream',
  encoding = 'utf-8',
  payload = createPayload(),
  metadata = {},
  actions,
  derived = [],
  relationships = [],
} = {}) {
  return {
    id,
    order,
    category,
    type,
    ...(format ? { format } : {}),
    mimeType,
    encoding,
    payload,
    metadata,
    ...(actions ? { actions } : {}),
    derived,
    relationships,
  };
}

export function createUniversalMessage({
  id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  role = 'user',
  timestamp = new Date().toISOString(),
  context = {},
  interaction,
  blocks = [],
} = {}) {
  return {
    specVersion:
      interaction || blocks.some((b) => b.type === 'form')
        ? '1.1.0'
        : SPEC_VERSION,
    ...(interaction ? { interaction } : {}),
    id,
    role,
    timestamp,
    context,
    blocks: blocks.map((b, idx) => ({ ...b, order: b.order ?? idx })),
  };
}
