import 'server-only';
import crypto from 'node:crypto';

const PAYSTACK_BASE_URL = 'https://api.paystack.co';
const REQUEST_TIMEOUT_MS = 15_000;

function getSecretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) {
    throw new Error('Missing environment variable: PAYSTACK_SECRET_KEY');
  }
  return key;
}

// ============================================================================
// Domain Types
// ============================================================================

export interface PaystackResponse<T> {
  status: boolean;
  message: string;
  data: T;
}

export interface PaystackMetadata {
  paymentId: string;
  studentId: string;
  matricNo: string;
  session: string;
  semester: 'FIRST' | 'SECOND';
  feeNames: string[];
  [key: string]: unknown;
}

export interface InitializeTransactionInput {
  email: string;
  /** Amount in Naira (will be safely converted to Kobo integers internally) */
  amountNaira: number | string;
  reference: string;
  callbackUrl: string;
  metadata: PaystackMetadata;
  channels?: Array<'card' | 'bank' | 'ussd' | 'qr' | 'mobile_money' | 'bank_transfer'>;
}

export interface InitializeTransactionData {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface VerifyTransactionData {
  id: number;
  domain: 'test' | 'live';
  status: 'success' | 'failed' | 'abandoned' | 'reversed' | 'pending';
  reference: string;
  /** Amount returned by Paystack in Kobo */
  amount: number;
  gateway_response: string;
  paid_at: string | null;
  created_at: string;
  channel: string;
  currency: 'NGN' | string;
  metadata: PaystackMetadata | null;
  customer: {
    id: number;
    email: string;
    customer_code: string;
  };
}

export interface PaystackWebhookEvent<T = VerifyTransactionData> {
  event: 'charge.success' | 'charge.failed' | 'transfer.success' | string;
  data: T;
}

export class PaystackError extends Error {
  public readonly statusCode: number;
  public readonly rawResponse?: unknown;

  constructor(message: string, statusCode = 500, rawResponse?: unknown) {
    super(message);
    this.name = 'PaystackError';
    this.statusCode = statusCode;
    this.rawResponse = rawResponse;
  }
}

// ============================================================================
// Financial Precision Helpers (Naira <-> Kobo)
// ============================================================================

/**
 * Converts a Naira amount (e.g., 45500.50 or Prisma Decimal string) into exact Kobo integer.
 * Avoids IEEE-754 floating-point drift (e.g., 19.99 * 100 = 1998.9999999999998).
 */
export function nairaToKobo(amountNaira: number | string): number {
  const normalized = String(amountNaira).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw new PaystackError(`Invalid Naira amount format: "${amountNaira}"`, 400);
  }

  const [whole, fraction = ''] = normalized.split('.');
  const koboPart = fraction.padEnd(2, '0');
  const kobo = Number(whole) * 100 + Number(koboPart);

  if (!Number.isSafeInteger(kobo) || kobo <= 0) {
    throw new PaystackError(`Amount out of safe integer range or <= 0: "${amountNaira}"`, 400);
  }

  return kobo;
}

/**
 * Converts Kobo integer back to Naira number.
 */
export function koboToNaira(amountKobo: number): number {
  if (!Number.isInteger(amountKobo) || amountKobo < 0) {
    throw new PaystackError(`Invalid Kobo amount: ${amountKobo}`, 400);
  }
  return amountKobo / 100;
}

/**
 * Generates a collision-resistant, traceable payment reference for Paystack.
 * Example: OAK-20261203-A8F92C1D
 */
export function generatePaymentReference(prefix = 'OAK'): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${randomPart}`;
}

// ============================================================================
// Core HTTP Client
// ============================================================================

async function paystackFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<PaystackResponse<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${PAYSTACK_BASE_URL}${endpoint}`, {
      ...options,
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    const json = (await response.json()) as PaystackResponse<T>;

    if (!response.ok || !json.status) {
      throw new PaystackError(
        json?.message || `Paystack API request failed with status ${response.status}`,
        response.status,
        json
      );
    }

    return json;
  } catch (error) {
    if (error instanceof PaystackError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new PaystackError('Paystack API request timed out', 504);
    }
    throw new PaystackError(
      error instanceof Error ? error.message : 'Unexpected network error communicating with Paystack',
      502,
      error
    );
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================================
// Public Paystack Operations
// ============================================================================

/**
 * Initializes a Paystack checkout session and returns the hosted authorization URL.
 */
export async function initializeTransaction(
  input: InitializeTransactionInput
): Promise<InitializeTransactionData> {
  const amountKobo = nairaToKobo(input.amountNaira);

  const response = await paystackFetch<InitializeTransactionData>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: input.email.trim().toLowerCase(),
      amount: amountKobo,
      currency: 'NGN',
      reference: input.reference,
      callback_url: input.callbackUrl,
      channels: input.channels ?? ['card', 'bank', 'ussd', 'bank_transfer'],
      metadata: input.metadata,
    }),
  });

  return response.data;
}

/**
 * Verifies a transaction directly against Paystack's servers by reference.
 * Always call this or verify webhook signatures before crediting an invoice.
 */
export async function verifyTransaction(reference: string): Promise<VerifyTransactionData> {
  const sanitizedRef = reference.trim();
  if (!sanitizedRef) {
    throw new PaystackError('Payment reference is required for verification', 400);
  }

  const encodedRef = encodeURIComponent(sanitizedRef);
  const response = await paystackFetch<VerifyTransactionData>(
    `/transaction/verify/${encodedRef}`,
    { method: 'GET' }
  );

  return response.data;
}

/**
 * Verifies the `x-paystack-signature` header using HMAC-SHA512 and a constant-time
 * comparison to prevent timing attacks.
 *
 * IMPORTANT: Pass the exact raw request body string (`await request.text()`),
 * NOT a re-stringified JSON object.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (
    !rawBody ||
    !signatureHeader ||
    !/^[a-f0-9]{128}$/i.test(signatureHeader.trim())
  ) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac('sha512', getSecretKey())
    .update(rawBody, 'utf8')
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  const receivedBuffer = Buffer.from(
    signatureHeader.trim(),
    'hex'
  );

  return crypto.timingSafeEqual(
    expectedBuffer,
    receivedBuffer
  );
}
