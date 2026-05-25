class AppError extends Error {
  statusCode: number;
  success: boolean;
  errors?: any;
  constructor(
    message: string,
    statusCode: number = 500,
    errors?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.success = false;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;