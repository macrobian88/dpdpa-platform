const HTML_TAG_REGEX = /<[^>]*>/g;

/**
 * Recursively strips HTML tags and trims string values in an object.
 * @param {*} value
 * @returns {*}
 */
function sanitize(value) {
  if (typeof value === 'string') {
    return value.replace(HTML_TAG_REGEX, '').trim();
  }
  if (Array.isArray(value)) {
    return value.map(sanitize);
  }
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitize(v);
    }
    return result;
  }
  return value;
}

/**
 * Factory that returns middleware to validate a request property against a Joi schema.
 * Sanitizes string fields (trim, strip HTML tags) before validation.
 * @param {import('joi').Schema} schema - Joi validation schema
 * @param {'body'|'query'|'params'} [source='body'] - Request property to validate
 * @returns {import('express').RequestHandler}
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    req[source] = sanitize(req[source]);

    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return res.status(400).json({
        error: 'Validation failed',
        code: 'VALIDATION_FAILED',
        details,
        correlationId: req.correlationId,
      });
    }

    req[source] = value;
    next();
  };
}
