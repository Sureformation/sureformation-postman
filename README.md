# Sure Formation Partner API Postman collection

[![CI](https://github.com/Sureformation/sureformation-postman/actions/workflows/validate.yml/badge.svg)](https://github.com/Sureformation/sureformation-postman/actions/workflows/validate.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

`sureformation-api-v1.postman_collection.json` is a Postman v2.1 collection with every `/v1` endpoint of the Partner API (formations and their sub-resources, companies, filings, service requests, documents, products, name check, partner, balance, customers, webhook endpoints, events and the sandbox), with an example body for each request.

## Use it

1. In Postman choose Import and add the collection plus `sureformation-sandbox.postman_environment.json` (and `sureformation-live.postman_environment.json` when you go live).
2. Pick the **Sure Formation Sandbox** environment and set `api_key` to your `sf_test_...` key.
3. Run **Partner, Retrieve the partner and key** to check the key, then **Sandbox, Top up the balance**, **Formations, Create a formation**, and so on. Ids from each response are saved into collection variables (`formation_id`, `company_id`, `filing_id`, `customer_id`, `endpoint_id`, ...), so the next request picks them up. The webhook endpoint's signing secret is saved as `webhook_secret`.

The environments differ only in `baseUrl` (`https://api-sandbox.sureformation.co.uk/v1` and `https://api.sureformation.co.uk/v1`) and the key placeholder.

## What the scripts do

- **Pre-request (collection level):** every POST gets an `Idempotency-Key` (a fresh UUID) unless the request already sets one. The key is saved as `last_idempotency_key`. To test a replay, set the header yourself with the same value.
- **Tests (collection level):** saves the `id` of the returned object by resource, and logs `code` and `request_id` on errors.

## Regenerate

The collection is generated from the app's OpenAPI document, so regenerate it when the API changes:

```bash
php artisan scramble:export --path=sdks/spec/openapi.json
node -e "const f='sdks/spec/openapi.json',j=require('./'+f);j.servers=[{url:'https://api.sureformation.co.uk/v1'},{url:'https://api-sandbox.sureformation.co.uk/v1'}];require('fs').writeFileSync(f,JSON.stringify(j,null,2)+'\n')"
node sdks/postman/scripts/generate.mjs
```

MIT licensed.
