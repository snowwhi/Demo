export const errorHandler = (err, req, res, next) => {
  console.error(err);

  // Default error format
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    message,
    errors: err.errors || undefined
  });
};
