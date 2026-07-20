export const errorHandler = (err, req, res, next) => {
  console.error(err);

  if (err.name === 'MulterError') {
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? 'File too large. Maximum size is 5MB.'
      : err.message;
    return res.status(400).json({ success: false, message });
  }

  if (err.message === 'Invalid file type. Only images are allowed.') {
    return res.status(400).json({ success: false, message: err.message });
  }

  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? 'Internal Server Error' : (err.message || 'Internal Server Error');

  res.status(statusCode).json({
    success: false,
    message,
    errors: err.errors || undefined
  });
};
