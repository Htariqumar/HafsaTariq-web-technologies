function notFound(req, res) {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ msg: 'API endpoint not found' });
  }
  return res
    .status(404)
    .send('<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px;background:#ece9e3;color:#1c1917;"><h1>404 - Page Not Found</h1><p><a href="/">Back to Stride Store</a></p></body></html>');
}

function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.name === 'CastError') {
    return res.status(400).json({ msg: 'Invalid resource ID format' });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ msg: err.message });
  }

  if (req.originalUrl.startsWith('/api')) {
    return res.status(500).json({ msg: 'Server Error' });
  }
  return res.status(500).send('Server Error');
}

module.exports = { notFound, errorHandler };
