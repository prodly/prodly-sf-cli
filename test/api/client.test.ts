import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { AddressInfo } from 'node:net';
import { Org, SfError } from '@salesforce/core';
import { TestContext } from '@salesforce/core/testSetup';
import { expect } from 'chai';
import { SinonStub } from 'sinon';
import { API_URL_ENV_VAR, api } from '../../src/api/client.js';
import { expectError } from '../expect-error.js';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  version: string;
};

describe('api client', () => {
  const $$ = new TestContext();
  let fetchStub: SinonStub<Parameters<typeof fetch>, ReturnType<typeof fetch>>;
  let refreshAuth: SinonStub;
  let org: Org;
  const envVars = [API_URL_ENV_VAR];
  let savedEnv: Record<string, string | undefined>;

  const lastRequest = (): { url: string; init: RequestInit; headers: Record<string, string> } => {
    const [url, init] = fetchStub.lastCall.args as [string, RequestInit];
    return { url, init, headers: init.headers as Record<string, string> };
  };

  beforeEach(() => {
    savedEnv = Object.fromEntries(envVars.map((name) => [name, process.env[name]]));
    envVars.forEach((name) => delete process.env[name]);
    fetchStub = $$.SANDBOX.stub(globalThis, 'fetch');
    refreshAuth = $$.SANDBOX.stub().resolves();
    org = {
      refreshAuth,
      getConnection: () => ({ accessToken: 'token-123', instanceUrl: 'https://example.my.salesforce.com' }),
    } as unknown as Org;
  });

  afterEach(() => {
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    $$.restore();
  });

  it('sends a GET to the production API with the control org headers and the user agent', async () => {
    fetchStub.resolves(new Response(JSON.stringify({ id: 'job-1' }), { status: 200 }));

    const result = await api.request({ org, method: 'GET', path: '/jobs/job-1' });

    expect(result).to.deep.equal({ id: 'job-1' });
    const { url, init, headers } = lastRequest();
    expect(url).to.equal('https://app-web.prodly.co/api/public/v1/jobs/job-1');
    expect(init.method).to.equal('GET');
    expect(init.body).to.equal(undefined);
    expect(headers).to.deep.equal({
      'prodly-platform-access-token': 'token-123',
      'prodly-control-org-base-url': 'https://example.my.salesforce.com',
      'User-Agent': `prodly-sf-cli/${version}`,
    });
  });

  it('renews the control org token before it sends the request', async () => {
    fetchStub.resolves(new Response('{}', { status: 200 }));

    await api.request({ org, method: 'GET', path: '/instances' });

    expect(refreshAuth.calledOnce).to.equal(true);
    expect(refreshAuth.calledBefore(fetchStub)).to.equal(true);
  });

  it('sends a body as JSON', async () => {
    fetchStub.resolves(new Response(JSON.stringify({ job: { id: 'job-1', status: 'QUEUED' } }), { status: 202 }));

    const result = await api.request({
      org,
      method: 'POST',
      path: '/checkout',
      body: { instanceId: 'i-1', name: 'n' },
    });

    expect(result).to.deep.equal({ job: { id: 'job-1', status: 'QUEUED' } });
    const { init, headers } = lastRequest();
    expect(init.method).to.equal('POST');
    expect(init.body).to.equal('{"instanceId":"i-1","name":"n"}');
    expect(headers['Content-Type']).to.equal('application/json');
  });

  for (const answer of ['nothing', 'an unfinished body']) {
    it(`gives up on a GET after a minute when the server sends ${answer}`, async () => {
      const server = createServer((_req, res) => {
        if (answer !== 'nothing') res.writeHead(200, { 'Content-Type': 'application/json' }).write('{"id":');
      });
      await new Promise<void>((resolve) => {
        server.listen(0, resolve);
      });
      process.env[API_URL_ENV_VAR] = `http://localhost:${(server.address() as AddressInfo).port}`;
      fetchStub.callThrough();
      const shortTimeout = AbortSignal.timeout(100);
      const timeout = $$.SANDBOX.stub(AbortSignal, 'timeout').returns(shortTimeout);

      try {
        const error = await expectError(() => api.request({ org, method: 'GET', path: '/jobs/job-1' }));

        expect(error.message).to.include('timeout');
        expect(timeout.calledOnceWithExactly(60_000)).to.equal(true);
      } finally {
        server.closeAllConnections();
        server.close();
      }
    });
  }

  for (const method of ['POST', 'PUT', 'DELETE'] as const) {
    it(`sets no time limit on a ${method}, which Prodly may already have applied`, async () => {
      fetchStub.resolves(new Response('{}', { status: 202 }));

      await api.request({ org, method, path: '/instances/i-1/branch', body: method === 'DELETE' ? undefined : {} });

      expect(lastRequest().init.method).to.equal(method);
      expect(lastRequest().init.signal).to.equal(undefined);
    });
  }

  it('returns nothing for a 204 without a body', async () => {
    fetchStub.resolves(new Response(null, { status: 204 }));

    const result = await api.request({ org, method: 'DELETE', path: '/instances/i-1' });

    expect(result).to.equal(undefined);
    expect(lastRequest().init.body).to.equal(undefined);
    expect(lastRequest().headers).to.not.have.property('Content-Type');
  });

  it(`sends the request to the base URL in ${API_URL_ENV_VAR}`, async () => {
    process.env[API_URL_ENV_VAR] = 'http://localhost:3000/';
    fetchStub.resolves(new Response('{"items":[]}', { status: 200 }));

    await api.request({ org, method: 'GET', path: '/instances' });

    expect(lastRequest().url).to.equal('http://localhost:3000/api/public/v1/instances');
  });

  it(`sends the request to production when ${API_URL_ENV_VAR} is empty`, async () => {
    process.env[API_URL_ENV_VAR] = '';
    fetchStub.resolves(new Response('{"items":[]}', { status: 200 }));

    await api.request({ org, method: 'GET', path: '/instances' });

    expect(lastRequest().url).to.equal('https://app-web.prodly.co/api/public/v1/instances');
  });

  it("reports the API's error code and message, then its details and the request ID", async () => {
    fetchStub.resolves(
      new Response(
        JSON.stringify({
          code: 'INVALID_REQUEST',
          error: 'The request body is not valid',
          details: ['unknown field "datasetId"', 'name: required'],
        }),
        { status: 400, headers: { 'x-request-id': 'req-42' } }
      )
    );

    const error = await expectError(() => api.request({ org, method: 'POST', path: '/checkout', body: {} }));

    expect(error).to.be.instanceOf(SfError);
    expect(error.name).to.equal('INVALID_REQUEST');
    expect(error.message).to.equal(
      'The request body is not valid\n- unknown field "datasetId"\n- name: required\nRequest ID: req-42'
    );
    expect((error as SfError).data).to.deep.equal({
      status: 400,
      code: 'INVALID_REQUEST',
      error: 'The request body is not valid',
      details: ['unknown field "datasetId"', 'name: required'],
      requestId: 'req-42',
    });
  });

  it('reports an error without details or request ID', async () => {
    fetchStub.resolves(
      new Response(JSON.stringify({ code: 'NOT_FOUND', error: 'Job not found', details: [] }), { status: 404 })
    );

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/jobs/nope' }));

    expect(error.name).to.equal('NOT_FOUND');
    expect(error.message).to.equal('Job not found');
  });

  it('keeps the API error when its details are not a list', async () => {
    fetchStub.resolves(
      new Response(JSON.stringify({ code: 'INVALID_REQUEST', error: 'Invalid request', details: 'name is required' }), {
        status: 400,
      })
    );

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.name).to.equal('INVALID_REQUEST');
    expect(error.message).to.equal('Invalid request');
  });

  it('reports the HTTP status when the error body is not an API error', async () => {
    fetchStub.resolves(
      new Response('<html>Bad Request</html>', {
        status: 400,
        statusText: 'Bad Request',
        headers: { 'x-request-id': 'req-7' },
      })
    );

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.name).to.equal('HTTP_400');
    expect(error.message).to.equal('The Prodly API answered 400 Bad Request.\nRequest ID: req-7');
    expect((error as SfError).actions).to.equal(undefined);
  });

  it('says the request was blocked before reaching Prodly when a 403 is not an API error', async () => {
    fetchStub.resolves(
      new Response('<html><center>403 Forbidden</center></html>', {
        status: 403,
        statusText: 'Forbidden',
        headers: { server: 'awselb/2.0', 'content-type': 'text/html' },
      })
    );

    const error = await expectError(() => api.request({ org, method: 'POST', path: '/checkout', body: {} }));

    expect(error.name).to.equal('HTTP_403');
    expect(error.message).to.equal(
      'The request was blocked before it reached Prodly (HTTP 403 Forbidden). This usually means the request is too large, such as a checkout with many metadata components.'
    );
    expect((error as SfError).actions).to.deep.equal(['If it keeps happening, contact Prodly support.']);
  });

  it("keeps the API's own 403 error", async () => {
    fetchStub.resolves(
      new Response(JSON.stringify({ code: 'FORBIDDEN', error: 'The user cannot manage this instance', details: [] }), {
        status: 403,
        statusText: 'Forbidden',
        headers: { 'x-request-id': 'req-8' },
      })
    );

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.name).to.equal('FORBIDDEN');
    expect(error.message).to.equal('The user cannot manage this instance\nRequest ID: req-8');
    expect((error as SfError).actions).to.equal(undefined);
  });

  for (const [status, statusText] of [
    [502, 'Bad Gateway'],
    [503, 'Service Unavailable'],
    [504, 'Gateway Timeout'],
  ] as const) {
    it(`says Prodly is unavailable when a ${status} is not an API error`, async () => {
      fetchStub.resolves(new Response('<html>Unavailable</html>', { status, statusText }));

      const error = await expectError(() => api.request({ org, method: 'GET', path: '/jobs/job-1' }));

      expect(error.name).to.equal(`HTTP_${status}`);
      expect(error.message).to.equal(`Prodly is unavailable right now (HTTP ${status} ${statusText}).`);
      expect((error as SfError).actions).to.deep.equal(['Try again in a few minutes.']);
    });
  }

  it('reports only the HTTP status when the response has no status text', async () => {
    fetchStub.resolves(new Response('', { status: 500 }));

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.name).to.equal('HTTP_500');
    expect(error.message).to.equal('The Prodly API answered 500.');
  });

  it('gives the error code when every address of the API refuses the connection', async () => {
    const cause = Object.assign(new AggregateError([new Error('one'), new Error('two')]), { code: 'ECONNREFUSED' });
    fetchStub.rejects(new TypeError('fetch failed', { cause }));

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.message).to.equal('Could not reach the Prodly API at https://app-web.prodly.co: ECONNREFUSED');
  });

  for (const body of ['<html>Sign in</html>', '', 'null', '{"items": [']) {
    it(`reports an answer that is not JSON: "${body}"`, async () => {
      fetchStub.resolves(new Response(body, { status: 200 }));

      const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

      expect(error.name).to.equal('INVALID_API_ANSWER');
      expect(error.message).to.equal("The Prodly API gave an answer that isn't valid JSON (HTTP 200).");
    });
  }

  it('names the base URL when the API cannot be reached', async () => {
    fetchStub.rejects(new TypeError('fetch failed', { cause: new Error('getaddrinfo ENOTFOUND app-web.prodly.co') }));

    const error = await expectError(() => api.request({ org, method: 'GET', path: '/instances' }));

    expect(error.name).to.equal('API_UNREACHABLE');
    expect(error.message).to.equal(
      'Could not reach the Prodly API at https://app-web.prodly.co: getaddrinfo ENOTFOUND app-web.prodly.co'
    );
  });
});
