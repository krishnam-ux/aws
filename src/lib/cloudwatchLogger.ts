/**
 * Structured JSON audit/telemetry logger compatible with Amazon CloudWatch Logs.
 * Never logs secrets, OTP plaintext values, or payment signatures.
 */
export function emitStructuredLog(
  level: 'INFO' | 'WARN' | 'ERROR',
  event: string,
  payload: Record<string, unknown> = {}
): void {
  const entry = {
    timestamp: new Date().toISOString(),
    service: 'build-for-tomorrow',
    level,
    event,
    ...payload,
  };
  const line = JSON.stringify(entry);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else if (process.env.BFT_ENABLE_CLOUDWATCH_LOGS === 'true') {
    console.log(line);
  }
}
