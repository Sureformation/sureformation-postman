#!/usr/bin/env node
/**
 * Builds the Postman v2.1 collection and the live/sandbox environments from sdks/spec/openapi.json.
 *
 *   php artisan scramble:export --path=sdks/spec/openapi.json   (from the repo root)
 *   node sdks/postman/scripts/generate.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const spec = JSON.parse(readFileSync(new URL('../spec/openapi.json', root), 'utf8'));

const LIST_FILTERS = ['limit', 'customer_id', 'external_reference', 'created_from', 'created_to', 'q', 'status'];

const resolve = (schema) => (schema && schema.$ref ? resolve(spec.components.schemas[schema.$ref.split('/').pop()]) : schema);

function example(schema, depth = 0) {
  schema = resolve(schema);
  if (!schema || depth > 4) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.examples?.length) return schema.examples[0];
  const variants = schema.oneOf ?? schema.anyOf;
  if (variants) return example(variants.find((v) => resolve(v)?.type !== 'null') ?? variants[0], depth + 1);
  if (schema.enum) return schema.enum[0];
  let type = schema.type;
  if (Array.isArray(type)) type = type.find((t) => t !== 'null');
  if (type === 'object' || schema.properties) {
    const out = {};
    for (const [key, value] of Object.entries(schema.properties ?? {})) out[key] = example(value, depth + 1);
    return out;
  }
  if (type === 'array') return [example(schema.items, depth + 1)];
  if (type === 'integer' || type === 'number') return 1;
  if (type === 'boolean') return true;
  return 'string';
}

const idVar = (name) => `{{${name.replace(/([A-Z])/g, '_$1').toLowerCase()}_id}}`;

function toPostmanPath(path) {
  return path.replace(/\{(\w+)\}/g, (_, name) => idVar(name));
}

function request(item) {
  const headers = [{ key: 'Accept', value: 'application/json' }];
  const url = { raw: `{{baseUrl}}${toPostmanPath(item.path)}`, host: ['{{baseUrl}}'], path: toPostmanPath(item.path).split('/').filter(Boolean) };
  if (item.query?.length) {
    url.query = item.query.map((key) => ({ key, value: '', disabled: true }));
  }
  const out = { method: item.method.toUpperCase(), header: headers, url };
  if (item.multipart) {
    out.body = { mode: 'formdata', formdata: item.multipart.map((key) => (key === 'file' ? { key, type: 'file', src: [] } : { key, value: '', type: 'text' })) };
  } else if (item.body !== undefined) {
    headers.push({ key: 'Content-Type', value: 'application/json' });
    out.body = { mode: 'raw', raw: JSON.stringify(item.body, null, 2), options: { raw: { language: 'json' } } };
  }
  return out;
}

const items = [];
for (const [path, methods] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
    const content = op.requestBody?.content ?? {};
    const isMultipart = Boolean(content['multipart/form-data']);
    const schema = (content['application/json'] ?? content['multipart/form-data'])?.schema;
    const queryNames = (op.parameters ?? []).filter((p) => p.in === 'query').map((p) => p.name);
    const isList = method === 'get' && queryNames.includes('cursor');
    const query = isList ? [...new Set([...queryNames.filter((n) => n !== 'cursor'), ...(['/formations', '/companies'].includes(path) ? LIST_FILTERS : ['limit']), 'cursor'])] : queryNames;
    items.push({
      method, path, query,
      tag: (op.tags?.[0] ?? 'Other').replace(/^./, (c) => c.toUpperCase()),
      name: op.summary ?? `${method.toUpperCase()} ${path}`,
      description: op.description,
      body: schema && !isMultipart ? example(schema) : undefined,
      multipart: isMultipart ? Object.keys(resolve(schema)?.properties ?? { file: 1 }) : undefined,
    });
  }
}

const folders = new Map();
for (const item of items) {
  if (!folders.has(item.tag)) folders.set(item.tag, []);
  folders.get(item.tag).push({
    name: item.name,
    request: { ...request(item), description: item.description },
  });
}

const collection = {
  info: {
    name: 'Sure Formation Partner API',
    description: 'UK and Irish company formations, filings and webhooks. Set the api_key variable in your environment, then run Formations > Create a formation. Every POST gets an Idempotency-Key automatically.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    version: '0.1.0',
  },
  auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{api_key}}', type: 'string' }] },
  event: [
    {
      listen: 'prerequest',
      script: {
        type: 'text/javascript',
        exec: [
          "if (pm.request.method === 'POST' && !pm.request.headers.has('Idempotency-Key')) {",
          "  const key = pm.variables.replaceIn('{{$guid}}');",
          "  pm.request.headers.add({ key: 'Idempotency-Key', value: key });",
          "  pm.collectionVariables.set('last_idempotency_key', key);",
          '}',
        ],
      },
    },
    {
      listen: 'test',
      script: {
        type: 'text/javascript',
        exec: [
          'let body = null;',
          'try { body = pm.response.json(); } catch (e) { /* not JSON */ }',
          "if (pm.response.code >= 400 && body) { console.log('Error', body.code, 'request', body.request_id); }",
          'const data = body && body.data;',
          "if (data && !Array.isArray(data) && data.id) {",
          "  const path = pm.request.url.getPath();",
          "  const names = { formations: 'formation_id', companies: 'company_id', filings: 'filing_id', 'service-requests': 'service_request_id', customers: 'customer_id', 'webhook-endpoints': 'endpoint_id', events: 'event_id' };",
          "  const segment = path.split('/').filter(Boolean).find((s) => names[s]);",
          "  if (segment) pm.collectionVariables.set(names[segment], data.id);",
          "  if (data.secret) pm.collectionVariables.set('webhook_secret', data.secret);",
          '}',
        ],
      },
    },
  ],
  variable: ['formation_id', 'company_id', 'filing_id', 'service_request_id', 'customer_id', 'endpoint_id', 'event_id', 'document_id', 'person_id', 'share_class_id', 'shareholding_id', 'last_idempotency_key', 'webhook_secret'].map((key) => ({ key, value: '' })),
  item: [...folders].map(([name, item]) => ({ name, item })),
};

writeFileSync(new URL('sureformation-api-v1.postman_collection.json', root), JSON.stringify(collection, null, 2) + '\n');

const environment = (name, baseUrl, keyHint) => ({
  name,
  values: [
    { key: 'baseUrl', value: baseUrl, type: 'default', enabled: true },
    { key: 'api_key', value: keyHint, type: 'secret', enabled: true },
  ],
  _postman_variable_scope: 'environment',
});

writeFileSync(new URL('sureformation-sandbox.postman_environment.json', root), JSON.stringify(environment('Sure Formation Sandbox', 'https://api-sandbox.sureformation.co.uk/v1', 'sf_test_REPLACE_ME'), null, 2) + '\n');
writeFileSync(new URL('sureformation-live.postman_environment.json', root), JSON.stringify(environment('Sure Formation Live', 'https://api.sureformation.co.uk/v1', 'sf_live_REPLACE_ME'), null, 2) + '\n');

console.log(`${items.length} requests in ${folders.size} folders`);
