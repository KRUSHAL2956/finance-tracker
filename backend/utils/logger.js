const LEVELS = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
  silent: -1
};

const SENSITIVE_KEY_PATTERN = /^(password|currentpassword|newpassword|cookie|cookies|set-cookie|sessionid|session_id|csrftoken|x-csrf-token|authorization|apikey|api_key|groq_api_key|token|secret|amount|transactions)$/i;

function getThreshold() {
  const configured = (process.env.LOG_LEVEL || 'info').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(LEVELS, configured)) {
    return LEVELS[configured];
  }
  return LEVELS.info;
}

function sanitizeString(value) {
  return String(value).replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').slice(0, 500);
}

function sanitizeValue(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return sanitizeString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return {
      name: sanitizeString(value.name || 'Error'),
      message: sanitizeString(value.message || '')
    };
  }
  if (depth >= 2) return '[Truncated]';
  if (Array.isArray(value)) {
    return value.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return sanitizeString(value);
}

function emit(level, message, meta = {}) {
  const threshold = getThreshold();
  if (threshold < 0 || LEVELS[level] > threshold) {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message: sanitizeString(message),
    ...sanitizeValue(meta)
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line); // eslint-disable-line no-console
  } else if (level === 'warn') {
    console.warn(line); // eslint-disable-line no-console
  } else {
    console.log(line); // eslint-disable-line no-console
  }
}

module.exports = {
  error: (msg, meta) => emit('error', msg, meta),
  warn: (msg, meta) => emit('warn', msg, meta),
  info: (msg, meta) => emit('info', msg, meta),
  debug: (msg, meta) => emit('debug', msg, meta),
  sanitizeString,
  sanitizeValue
};

