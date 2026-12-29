import { readFileSync } from 'node:fs';
import { Messages, Org, SfError } from '@salesforce/core';
import { ApiErrorBody } from './types.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'api');

export const API_URL_ENV_VAR = 'PRODLY_API_URL';
export const PRODUCTION_API_URL = 'https://app-web.prodly.co';
const BASE_PATH = '/api/public/v1';
const READ_TIMEOUT_MS = 60_000;

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  version: string;
};
export const USER_AGENT = `prodly-sf-cli/${version}`;

export type ApiRequest = {
  /** The control org: its token and instance URL authenticate the request. */
  org: Org;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** The path under /api/public/v1, such as /jobs/123. */
  path: string;
  body?: unknown;
};

// Always production for customers. PRODLY_API_URL points the CLI at another web app server for Prodly's own
// testing, and is deliberately left out of the README.
const resolveBaseUrl = (): string => {
  const apiUrl = process.env[API_URL_ENV_VAR];
  return apiUrl ? apiUrl.replace(/\/+$/, '') : PRODUCTION_API_URL;
};

const isApiErrorBody = (value: unknown): value is ApiErrorBody =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as ApiErrorBody).code === 'string' &&
  typeof (value as ApiErrorBody).error === 'string';

const parseErrorBody = (text: string): ApiErrorBody | undefined => {
  try {
    const body: unknown = JSON.parse(text);
    return isApiErrorBody(body) ? body : undefined;
  } catch {
    return undefined;
  }
};

// Answers without Prodly's JSON error body come from the load balancer or firewall in front of the API, not from Prodly.
const UNAVAILABLE_STATUSES = new Set([502, 503, 504]);

const describeHttpStatus = (response: Response): { message: string; actions?: string[] } => {
  const status = `${response.status} ${response.statusText}`.trim();
  if (response.status === 403) {
    return {
      message: messages.getMessage('error.Blocked', [status]),
      actions: messages.getMessages('error.Blocked.actions'),
    };
  }
  if (UNAVAILABLE_STATUSES.has(response.status)) {
    return {
      message: messages.getMessage('error.Unavailable', [status]),
      actions: messages.getMessages('error.Unavailable.actions'),
    };
  }
  return { message: messages.getMessage('error.HttpStatus', [status]) };
};

const toApiError = (response: Response, text: string): SfError => {
  const requestId = response.headers.get('x-request-id') ?? undefined;
  const body = parseErrorBody(text);
  const code = body?.code ?? `HTTP_${response.status}`;
  const { message, actions } = body ? { message: body.error, actions: undefined } : describeHttpStatus(response);
  const details = Array.isArray(body?.details) ? body.details.map(String) : [];

  const lines = [message, ...details.map((detail) => `- ${detail}`)];
  if (requestId) lines.push(messages.getMessage('info.RequestId', [requestId]));

  const error = new SfError(lines.join('\n'), code, actions);
  error.setData({ status: response.status, code, error: message, details, requestId });
  return error;
};

// Every answer with a body is a JSON object, so anything else, such as a proxy's sign-in page, isn't from Prodly.
const parseAnswer = (response: Response, text: string): unknown => {
  let answer: unknown;
  try {
    answer = JSON.parse(text);
  } catch {
    // Reported below, like any other answer that isn't an object.
  }
  if (typeof answer === 'object' && answer !== null) return answer;
  throw new SfError(
    messages.getMessage('error.InvalidAnswer', [response.status]),
    'INVALID_API_ANSWER',
    messages.getMessages('error.InvalidAnswer.actions')
  );
};

/** When every address of the host fails, the cause has no message of its own, only a code such as ECONNREFUSED. */
const describeFetchError = (error: unknown): string => {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  if (!(cause instanceof Error)) return String(cause);
  return cause.message.length ? cause.message : (cause as NodeJS.ErrnoException).code ?? String(error);
};

const request = async <T>({ org, method, path, body }: ApiRequest): Promise<T> => {
  // fetch does not renew an expired token the way the org's own connection does, so renew it first.
  await org.refreshAuth();
  const connection = org.getConnection();

  const baseUrl = resolveBaseUrl();
  const headers: Record<string, string> = {
    'prodly-platform-access-token': connection.accessToken ?? '',
    'prodly-control-org-base-url': connection.instanceUrl,
    'User-Agent': USER_AGENT,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${baseUrl}${BASE_PATH}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      // Only reads: a request that changes something may already have been applied when it times out.
      signal: method === 'GET' ? AbortSignal.timeout(READ_TIMEOUT_MS) : undefined,
    });
    text = await response.text();
  } catch (error) {
    throw new SfError(
      messages.getMessage('error.Unreachable', [baseUrl, describeFetchError(error)]),
      'API_UNREACHABLE',
      messages.getMessages('error.Unreachable.actions')
    );
  }

  if (!response.ok) throw toApiError(response, text);
  if (response.status === 204) return undefined as T;
  return parseAnswer(response, text) as T;
};

/** The one client for Prodly's public API. Commands call api.request so that tests can stub it. */
export const api = { request };
