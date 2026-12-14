# Changelog

All notable changes to this package are documented here. The format follows Keep a Changelog; versions follow SemVer.

## 0.5.0 - 2026-12-14

- Regenerated from the 0.5.0 OpenAPI description (`POST /companies/{id}/refresh`, `GET /companies/{id}/filings/B1/prefill`, `company.updated`).

## 0.4.0 - 2026-12-13

- Regenerated from the 0.4.0 OpenAPI description (`POST /sandbox/companies/{id}/simulate`, `incorporated_on` on the formation simulator, officer `relationship_id`, `birth_month` and `birth_year`).

## 0.3.0 - 2026-12-11

- Regenerated from the 0.3.0 OpenAPI description (`GET /office-addresses`, product `addresses`, `use_office_service` / `office_address_id` and `use_service_address_service` / `service_address_id`).

## 0.2.0 - 2026-12-11

- Regenerated from the 0.2.0 OpenAPI description (product `company_type`, balance and webhook endpoint changes).

## 0.1.0 - 2026-12-09

- First release: every `/v1` request with example bodies, sandbox and live environments, an automatic `Idempotency-Key` on POSTs and id capture into collection variables.
- Irish signature requests (formation signatures, filing signature pages) and company document upload; the generator no longer needs its own copy of the customer requests.
