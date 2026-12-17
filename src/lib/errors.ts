export type AppErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "CONFIGURATION"
  | "UNEXPECTED";

export class AppError extends Error {
  code: AppErrorCode;
  status: number;
  field?: string;

  constructor(code: AppErrorCode, message: string, options?: { field?: string; status?: number }) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.field = options?.field;
    this.status =
      options?.status ??
      {
        UNAUTHENTICATED: 401,
        FORBIDDEN: 403,
        NOT_FOUND: 404,
        VALIDATION: 400,
        CONFLICT: 409,
        RATE_LIMITED: 429,
        CONFIGURATION: 500,
        UNEXPECTED: 500,
      }[code];
  }
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; field?: string; code?: AppErrorCode };

export function toActionError(error: unknown): { ok: false; error: string; field?: string; code?: AppErrorCode } {
  if (error instanceof AppError) {
    return { ok: false, error: error.message, field: error.field, code: error.code };
  }
  console.error("[action error]", error);
  return {
    ok: false,
    error: "Something went wrong. Please try again.",
    code: "UNEXPECTED",
  };
}
