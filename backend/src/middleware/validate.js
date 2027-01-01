/**
 * Factory that returns middleware to validate a request property against a Joi schema.
 * @param {import('joi').Schema} schema - Joi validation schema
 * @param {'body'|'query'|'params'} [property='body'] - Request property to validate
 * @returns {import('express').RequestHandler}
 */
export function validate(schema, property = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return res.status(400).json({ error: 'Validation failed', details });
    }

    req[property] = value;
    next();
  };
}
