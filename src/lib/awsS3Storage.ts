import crypto from 'crypto';

/**
 * Zero-dependency Amazon S3 private object storage adapter using AWS Signature v4.
 * Activates ONLY when AWS_S3_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, and
 * AWS_SECRET_ACCESS_KEY are all configured. Never exposes objects publicly.
 */
export interface S3ConfigStatus {
  configured: boolean;
  bucket: string | null;
  region: string | null;
  accessKeyId: string | null;
  secretAccessKey: string | null;
  sessionToken: string | null;
}

export function getAwsS3Config(): S3ConfigStatus {
  const bucket = process.env.AWS_S3_BUCKET?.trim() || null;
  const region = process.env.AWS_REGION?.trim() || process.env.AWS_DEFAULT_REGION?.trim() || null;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim() || null;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim() || null;
  const sessionToken = process.env.AWS_SESSION_TOKEN?.trim() || null;
  const configured = Boolean(bucket && region && accessKeyId && secretAccessKey);
  return { configured, bucket, region, accessKeyId, secretAccessKey, sessionToken };
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeS3Key(key: string): string {
  return key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

function deriveSigningKey(secretKey: string, dateStamp: string, region: string, service = 's3'): Buffer {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

export async function uploadPrivateObjectToS3(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<{ bucket: string; key: string; etag?: string }> {
  const cfg = getAwsS3Config();
  if (!cfg.configured || !cfg.bucket || !cfg.region || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error('Amazon S3 environment credentials are not configured.');
  }

  const host = `${cfg.bucket}.s3.${cfg.region}.amazonaws.com`;
  const encodedKey = encodeS3Key(params.key.replace(/^\/+/, ''));
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const payloadHash = sha256Hex(params.body);

  const canonicalHeadersList: Array<[string, string]> = [
    ['content-type', params.contentType],
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  if (cfg.sessionToken) {
    canonicalHeadersList.push(['x-amz-security-token', cfg.sessionToken]);
  }
  canonicalHeadersList.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = canonicalHeadersList.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = canonicalHeadersList.map(([k]) => k).join(';');

  const canonicalRequest = [
    'PUT',
    `/${encodedKey}`,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  const headers: Record<string, string> = {
    'Content-Type': params.contentType,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (cfg.sessionToken) {
    headers['x-amz-security-token'] = cfg.sessionToken;
  }

  const res = await fetch(`https://${host}/${encodedKey}`, {
    method: 'PUT',
    headers,
    body: new Uint8Array(params.body),
  });

  if (!res.ok) {
    throw new Error(`Amazon S3 upload failed with HTTP ${res.status}.`);
  }

  return {
    bucket: cfg.bucket,
    key: params.key.replace(/^\/+/, ''),
    etag: res.headers.get('etag') || undefined,
  };
}

/**
 * Generates a short-lived SigV4 presigned GET URL for private S3 objects.
 * Never makes objects publicly readable.
 */
export function generateS3PresignedGetUrl(params: {
  key: string;
  bucket?: string;
  expiresInSeconds?: number;
  downloadFileName?: string;
}): string {
  const cfg = getAwsS3Config();
  const bucket = params.bucket || cfg.bucket;
  if (!cfg.configured || !bucket || !cfg.region || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error('Amazon S3 environment credentials are not configured.');
  }

  const expires = Math.min(3600, Math.max(60, Math.round(params.expiresInSeconds || 300)));
  const host = `${bucket}.s3.${cfg.region}.amazonaws.com`;
  const encodedKey = encodeS3Key(params.key.replace(/^\/+/, ''));
  const { amzDate, dateStamp } = formatAmzDate(new Date());
  const scope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${cfg.accessKeyId}/${scope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  if (cfg.sessionToken) {
    queryParams.push(['X-Amz-Security-Token', cfg.sessionToken]);
  }
  if (params.downloadFileName) {
    const safe = params.downloadFileName.replace(/["\r\n]/g, '_');
    queryParams.push(['response-content-disposition', `attachment; filename="${safe}"`]);
  }
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    'GET',
    `/${encodedKey}`,
    canonicalQuery,
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex');

  return `https://${host}/${encodedKey}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
