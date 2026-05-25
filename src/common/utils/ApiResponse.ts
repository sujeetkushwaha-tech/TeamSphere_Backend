class ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
  meta?: any;
  constructor(
    success: boolean,
    message: string,
    data: T | null = null,
    meta?: any
  ) {
    this.success = success;
    this.message = message;
    this.data = data;
    this.meta = meta;
  }
}

export default ApiResponse;