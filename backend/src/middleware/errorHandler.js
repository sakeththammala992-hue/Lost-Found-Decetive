export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  console.error('API Error:', err);

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: details.join(' '), details });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate record already exists.' });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource identifier format.' });
  }

  if (err.message?.includes('image files are allowed') || err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: err.message || 'Invalid file upload.' });
  }

  return res.status(err.statusCode || 500).json({
    message: err.message || 'Internal server error.',
  });
}
