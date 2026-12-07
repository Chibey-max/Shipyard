export type SdkErrorCode = "HTTP" | "UNREACHABLE" | "NOT_FOUND" | "BAD_RESPONSE" | "ATTEST" | "INPUT";

export class ShipyardError extends Error {
  constructor(
    readonly code: SdkErrorCode,
    message: string,
    readonly status?: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ShipyardError";
  }
}
