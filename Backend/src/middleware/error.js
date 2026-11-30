import multer from 'multer';

export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';
  let fields = err.fields;

  if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 2 MB or smaller.' : err.message;
  } else if (err.name === 'ValidationError') {
    status = 400;
    fields = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
    message = Object.values(fields)[0];
  } else if (err.code === 11000) {
    status = 409;
    const key = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'field';
    message = key === 'phone' ? 'This phone number is already registered.' : 'This email is already registered.';
    fields = { [key]: message };
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON body.';
  }

  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 && process.env.NODE_ENV === 'production' ? 'Server error.' : message, fields });
}
