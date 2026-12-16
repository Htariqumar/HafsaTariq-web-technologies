function notFound(req, res) {
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ msg: 'API endpoint not found' });
  }
  return res.status(404).render('shop/index', {
    title: '404 - Page Not Found',
    products: [],
    activeFilter: 'all',
    searchQuery: '',
    currentPage: 1,
    totalPages: 0,
    totalProducts: 0,
    pageSize: 8
  });
}

function errorHandler(err, req, res, next) {
  console.error(err);

  if (err.name === 'CastError') {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(400).json({ msg: 'Invalid resource ID format' });
    }
    req.flash('error', 'Invalid item requested.');
    return res.redirect('/shop');
  }

  if (err.name === 'ValidationError') {
    if (req.originalUrl.startsWith('/api')) {
      return res.status(400).json({ msg: err.message });
    }
    req.flash('error', err.message);
    return res.redirect('/shop');
  }

  if (req.originalUrl.startsWith('/api')) {
    return res.status(500).json({ msg: 'Server Error' });
  }
  return res.status(500).send('Server Error');
}

module.exports = { notFound, errorHandler };
