/**
 * @file Security primitives for Argon2id passwords, SHA-256 token/OTP digests, and jose JWTs.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto';
import argon2 from 'argon2';
import { SignJWT, jwtVerify } from 'jose';
import { AppError, ErrorCode } from '@nutritrack/shared';

export interface AccessTokenClaims {
  sub: string;
  deviceId: string;
}

/**
 * Hash a plaintext password with Argon2id (64 MiB memory, 3 iterations).
 */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65_536,
    timeCost: 3,
    parallelism: 1,
  });
}

/**
 * Verify a plaintext password against its stored Argon2id hash.
 */
export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}

/**
 * Compute deterministic SHA-256 hex digest with optional server pepper.
 */
export function sha256Hex(value: string, pepper = ''): string {
  return createHash('sha256').update(`${pepper}:${value}`).digest('hex');
}

/**
 * Generate a 6-digit numeric OTP code using cryptographically secure CSPRNG.
 */
export function generateOtpCode(): string {
  return String(randomInt(100_000, 1_000_000));
}

/**
 * Generate a high-entropy opaque refresh token string.
 */
export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

/**
 * Sign a short-lived (15 min) HS256 access JWT.
 */
export async function signAccessJwt(
  claims: AccessTokenClaims,
  secret: string,
  expiresIn = '15m',
): Promise<string> {
  const key = new TextEncoder().encode(secret);
  return new SignJWT({ did: claims.deviceId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

/**
 * Verify an HS256 access JWT and extract user + device claims.
 */
export async function verifyAccessJwt(token: string, secret: string): Promise<AccessTokenClaims> {
  try {
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
    const sub = payload.sub;
    const did = payload['did'];
    if (typeof sub !== 'string' || typeof did !== 'string') {
      throw new Error('Malformed token claims');
    }
    return { sub, deviceId: did };
  } catch (cause) {
    throw new AppError({
      code: ErrorCode.UNAUTHORIZED,
      message: 'Access token invalid or expired.',
      httpStatus: 401,
      cause,
    });
  }
}
