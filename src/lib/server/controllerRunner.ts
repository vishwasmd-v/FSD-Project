import { NextRequest, NextResponse } from 'next/server';
import { errorHandler } from '@backend/middleware/errorMiddleware';

type RateEntry = { count: number; resetAt: number };
const rateBuckets = new Map<string, RateEntry>();

/**
 * Lightweight sliding-window rate limiter safe for serverless instances
 */
export function checkServerlessRateLimit(key: string, maxRequests = 30, windowMs = 15 * 60 * 1000): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (name) {
      try {
        cookies[name] = decodeURIComponent(value);
      } catch {
        cookies[name] = value;
      }
    }
  }
  return cookies;
}

function serializeCookie(name: string, value: string, options: Record<string, any> = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (options.expires instanceof Date) {
    parts.push(`Expires=${options.expires.toUTCString()}`);
  }
  if (typeof options.maxAge === 'number') {
    parts.push(`Max-Age=${Math.floor(options.maxAge / 1000)}`);
  }
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) {
    const s = String(options.sameSite).toLowerCase();
    parts.push(`SameSite=${s === 'strict' ? 'Strict' : s === 'none' ? 'None' : 'Lax'}`);
  }
  return parts.join('; ');
}

export interface AdapterOptions {
  rateLimit?: { bucket: string; max: number; windowMs?: number };
}

/**
 * Runs an Express-style controller/middleware chain inside a Next.js App Router Route Handler
 * with full support for JSON, multipart FormData buffers, cookies, JWT, and binary downloads.
 */
export async function runControllerChain(
  handlers: Array<(req: any, res: any, next: (err?: any) => void) => any>,
  request: NextRequest | Request,
  routeParams: Record<string, string> = {},
  options: AdapterOptions = {}
): Promise<Response> {
  const urlObj = new URL(request.url);
  const headersObj: Record<string, string> = {};
  request.headers.forEach((v, k) => {
    headersObj[k.toLowerCase()] = v;
  });

  const clientIp =
    headersObj['x-forwarded-for']?.split(',')[0]?.trim() ||
    headersObj['x-real-ip'] ||
    'unknown';

  if (options.rateLimit) {
    const allowed = checkServerlessRateLimit(
      `${options.rateLimit.bucket}:${clientIp}`,
      options.rateLimit.max,
      options.rateLimit.windowMs || 15 * 60 * 1000
    );
    if (!allowed) {
      return NextResponse.json(
        {
          success: false,
          message: 'Too many requests from this IP. Please try again later.',
        },
        { status: 429 }
      );
    }
  }

  const queryObj: Record<string, string> = {};
  urlObj.searchParams.forEach((v, k) => {
    queryObj[k] = v;
  });

  let parsedBody: Record<string, any> = {};
  let uploadedFile: any = undefined;
  const contentType = (headersObj['content-type'] || '').toLowerCase();

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    if (contentType.includes('multipart/form-data')) {
      try {
        const formData = await request.formData();
        for (const [key, value] of Array.from(formData.entries())) {
          if (typeof value === 'object' && value !== null && typeof (value as File).arrayBuffer === 'function') {
            const fileObj = value as File;
            const buffer = Buffer.from(await fileObj.arrayBuffer());
            if (!uploadedFile || key === 'report' || key === 'file') {
              uploadedFile = {
                fieldname: key,
                originalname: fileObj.name || 'document',
                mimetype: fileObj.type || 'application/octet-stream',
                size: fileObj.size ?? buffer.length,
                buffer,
              };
            }
          } else {
            parsedBody[key] = String(value);
          }
        }
      } catch {
        return NextResponse.json(
          { success: false, message: 'Invalid multipart form payload.' },
          { status: 400 }
        );
      }
    } else if (contentType.includes('application/json')) {
      try {
        const rawText = await request.text();
        parsedBody = rawText.trim() ? JSON.parse(rawText) : {};
      } catch {
        return NextResponse.json(
          { success: false, message: 'Invalid JSON request payload.' },
          { status: 400 }
        );
      }
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      try {
        const rawText = await request.text();
        const form = new URLSearchParams(rawText);
        form.forEach((v, k) => {
          parsedBody[k] = v;
        });
      } catch {
        parsedBody = {};
      }
    }
  }

  const req: any = {
    method: request.method,
    url: urlObj.pathname + urlObj.search,
    originalUrl: urlObj.pathname + urlObj.search,
    path: urlObj.pathname,
    ip: clientIp,
    headers: headersObj,
    cookies: parseCookies(headersObj['cookie'] || null),
    query: queryObj,
    params: routeParams || {},
    body: parsedBody,
    file: uploadedFile,
  };

  let statusCode = 200;
  const responseHeaders = new Headers();
  const setCookies: string[] = [];
  let finished = false;
  let finalResponse: Response | null = null;

  const finalize = (payload: any, isJson = false) => {
    if (finished) return;
    finished = true;

    for (const cookieStr of setCookies) {
      responseHeaders.append('Set-Cookie', cookieStr);
    }

    if (isJson) {
      if (!responseHeaders.has('Content-Type')) {
        responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
      }
      finalResponse = new NextResponse(JSON.stringify(payload), {
        status: statusCode,
        headers: responseHeaders,
      });
      return;
    }

    if (Buffer.isBuffer(payload) || payload instanceof Uint8Array) {
      finalResponse = new NextResponse(new Uint8Array(payload), {
        status: statusCode,
        headers: responseHeaders,
      });
      return;
    }

    finalResponse = new NextResponse(payload == null ? null : String(payload), {
      status: statusCode,
      headers: responseHeaders,
    });
  };

  const res: any = {
    statusCode: 200,
    status(code: number) {
      statusCode = code;
      this.statusCode = code;
      return this;
    },
    setHeader(name: string, value: string | string[]) {
      if (Array.isArray(value)) {
        value.forEach((v) => responseHeaders.append(name, v));
      } else {
        responseHeaders.set(name, String(value));
      }
      return this;
    },
    set(name: string, value: string | string[]) {
      return this.setHeader(name, value);
    },
    cookie(name: string, value: string, opts: Record<string, any> = {}) {
      setCookies.push(serializeCookie(name, value, opts));
      return this;
    },
    clearCookie(name: string, opts: Record<string, any> = {}) {
      setCookies.push(
        serializeCookie(name, '', { ...opts, expires: new Date(0) })
      );
      return this;
    },
    json(data: any) {
      finalize(data, true);
      return this;
    },
    send(body: any) {
      if (typeof body === 'object' && !Buffer.isBuffer(body) && !(body instanceof Uint8Array)) {
        return this.json(body);
      }
      finalize(body, false);
      return this;
    },
    end(body?: any) {
      finalize(body ?? null, false);
      return this;
    },
  };

  for (const handler of handlers) {
    if (finished) break;

    let nextCalled = false;
    let passedError: any = null;

    const maybePromise = handler(req, res, (err?: any) => {
      nextCalled = true;
      if (err) passedError = err;
    });

    if (maybePromise && typeof maybePromise.then === 'function') {
      try {
        await maybePromise;
      } catch (err) {
        passedError = err;
      }
    }

    if (passedError) {
      errorHandler(passedError, req, res, () => {});
      break;
    }

    if (!finished && !nextCalled) {
      // Wait tick in case handler resolved async callback style before sending
      break;
    }
  }

  if (!finalResponse) {
    return NextResponse.json(
      { success: false, message: 'No response returned by API handler.' },
      { status: 500 }
    );
  }

  return finalResponse;
}
