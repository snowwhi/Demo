export const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // ✅ Multer errors
  if (err.name === 'MulterError') {
    let message = err.message;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'File too large. Maximum size is 5MB.';
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected file field. Only "screenshot" is allowed.';
    }
    return res.status(400).json({ 
      success: false, 
      message 
    });
  }

  // ✅ File type validation error
  if (err.message === 'Invalid file type. Only images are allowed.') {
    return res.status(400).json({ 
      success: false, 
      message: err.message 
    });
  }

  // ✅ Validation errors from express-validator
  if (err.name === 'ValidationError' || err.type === 'validation') {
    return res.status(400).json({
      success: false,
      message: err.message || 'Validation error',
      errors: err.errors || undefined
    });
  }

  // ✅ Default error
  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 
    ? 'Internal Server Error' 
    : (err.message || 'Internal Server Error');

  res.status(statusCode).json({
    success: false,
    message,
    errors: err.errors || undefined
  });
};