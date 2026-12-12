export function notFound(req, res) {
  res.status(404).json({ message: 'Route not found' });
}

export default function errorHandler(err, req, res, next) {
  if (err.code === '23505') {
    return res.status(409).json({
      message: 'A record with these details already exists'
    });
  }

  if (['23514', '22P02'].includes(err.code)) {
    return res.status(400).json({
      message: 'Invalid data provided'
    });
  }

  if (['ValidationError', 'CastError'].includes(err.name)) {
    return res.status(400).json({
      message: err.name === 'CastError'
        ? 'Invalid resource value'
        : err.message
    });
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({
      message: err.message
    });
  }

  const status = err.status || 500;

  if (status >= 500) {
    console.error('Server error:', err.message);
  }

  res.status(status).json({
    message: status < 500
      ? err.message
      : 'Internal server error'
  });
}
