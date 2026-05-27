interface ApiResponseProps<T, M = unknown> {
  success: boolean;
  message: string;
  data?: T | null;
  meta?: M;
}

const apiResponse = <T, M = unknown>({
  success,
  message,
  data = null,
  meta,
}: ApiResponseProps<T, M>) => {
  return {
    success,
    message,
    data,
    meta,
  };
};

export default apiResponse;