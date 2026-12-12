export const body = (required = []) => (req, res, next) => {
  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ message: 'A request body is required' });
  }

  const missing = required.filter(
    key => req.body[key] === undefined || req.body[key] === ''
  );

  if (missing.length) {
    return res.status(400).json({
      message: `Missing required fields: ${missing.join(', ')}`
    });
  }

  next();
};

export const objectId = (req, res, next) => {
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuid.test(req.params.id)) {
    return res.status(400).json({ message: 'Invalid resource id' });
  }

  next();
};
