# Agent instructions for this project

## Project summary

This is a small, local EV-charger project for a course assignment. It syncs Serbia charger data from the Open Charge Map (OCM) API into DynamoDB, exposes chargers by town through API Gateway/Lambda, and serves a Leaflet map from an S3 static website. The normal runtime is MiniStack on Docker Compose, not a real AWS account.

Read [README.md](../README.md) and [projekat.pdf](../projekat.pdf) before making implementation changes. The PDF is the assignment specification. Preserve the educational, TODO-driven structure unless the user explicitly asks for a broader refactor.

## Repository layout

- `serverless.yml` defines Lambdas, EventBridge, DynamoDB, API Gateway/CORS, S3, IAM, and the Serverless deployment.
- `functions/` contains Python Lambda handlers and shared helpers.
- `web/` contains the plain HTML, CSS, and JavaScript Leaflet page.
- `scripts/upload-web.js` uploads the static website to S3.
- `docs/ocm-primer.json` is an example OCM API response.
- `docker-compose.yml` starts MiniStack and StackDeck.
- `bin/` contains Docker-based Node/npm/npx/Serverless wrappers.

Do not treat `node_modules/`, `.serverless/`, generated `.serverless` state, or MiniStack state as source. Do not commit `.env` or any OCM API key.

## Existing conventions

- Keep Python Lambda code compatible with Python 3.11 and AWS Lambda packaging under `functions/**`.
- Use the existing module layout and imports:
  - `functions.db.table` for the DynamoDB table.
  - `functions.responses.json_response` for API Gateway JSON responses.
  - `functions.towns.normalize_town` and `town_from_address` for consistent town names.
- Use Python standard-library HTTP utilities for OCM, and add a descriptive `User-Agent` header. Use `urllib.request` rather than adding an HTTP dependency.
- `TABLE_NAME` and `OCM_API_KEY` must come from environment variables configured in `serverless.yml`; never hardcode credentials or API keys.
- DynamoDB values must use `Decimal(str(value))` for floats. JSON responses must convert `Decimal` values through `to_number`.
- Keep the API response and frontend field names consistent with the existing TODO contracts and OCM data mapping.
- Use plain JavaScript in `web/`; do not introduce a frontend framework or bundler.
- Use text content/DOM APIs in the frontend instead of `innerHTML` for OCM-provided text.
- Keep comments concise and use TODO comments when a requested exercise step is intentionally left for the student.

## Town normalization

Treat town normalization as a shared, deterministic rule used both while storing and while querying.

The intended sequence is:

1. Strip whitespace and convert to lower case.
2. Transliterate Cyrillic using `CYRILLIC_TO_LATIN`.
3. Remove diacritics.
4. Remove the configured noise words and collapse whitespace.
5. Apply `TOWN_ALIASES`.

If OCM provides no town, infer Belgrade only from the postal-code fallback described by `town_from_address`. Do not guess town names elsewhere.

## DynamoDB and Serverless conventions

- The DynamoDB partition key is the charger ID and the town lookup uses a GSI named `TownIndex` on the `town` attribute.
- Use DynamoDB `Query` on `TownIndex` for town searches; do not use `Scan`.
- Batch-sync chargers with `table.batch_writer()` rather than writing each item individually.
- Keep IAM statements restricted to the DynamoDB operations and resources used by the Lambdas.
- Add provider environment variables and CORS only as the assignment architecture requires.
- Keep resource names, table names, bucket names, stage names, and GSI names aligned across `serverless.yml`, Python code, upload scripts, and documentation.
- Preserve `stage: local` and the `serverless-localstack` integration.
- CloudFormation/S3 bucket policy changes must support static website access and the local emulator.

## Frontend conventions

- The API base URL is supplied by `?api=<URL>` in the browser address.
- Display missing charger values as `N/A`.
- One popup per charger and one Leaflet marker per charger.
- Clear existing markers before showing a new search result.
- Fit the map to returned charger markers and show the returned charger count in the status area.
- Encode town names in the API query with `URLSearchParams`/`encodeURIComponent`; handle fetch failures by surfacing the status text and logging useful details.

## Development workflow

Run commands from `PROJEKAT/`:

```sh
docker compose up -d
./bin/npm install
cp .env.example .env  # only if .env is absent; enter a local OCM key
./bin/npm run deploy
./bin/npm run invoke -- syncChargers
./bin/npm run invoke -- getChargers
./bin/npm run logs -- syncChargers
./bin/npm run logs -- getChargers
./bin/npm run url
./bin/npm run upload
```

Do not install Node, Python, AWS CLI, or Serverless globally; use the Docker wrappers and `docker compose` services. Do not run `npm audit fix --force`. Do not use `npm run remove` with MiniStack.

For a one-time local service check:

```sh
docker compose up -d
./bin/npm run deploy
curl "http://<api-id>.execute-api.localhost:4566/chargers?town=Beograd"
```

Obtain the exact API ID with `./bin/npm run url`. Add `?api=<URL>` when opening the uploaded or local page.

## Validation

There is no existing automated Python or JavaScript test suite. Before completion:

1. Validate the Serverless configuration by running `./bin/npm run deploy`.
2. Invoke `syncChargers` and confirm DynamoDB contains expected normalized items.
3. Invoke or call `getChargers` for both Cyrillic/diacritic and mixed-case town input.
4. Run `./bin/npm run upload` and verify `index.html` is served with `text/html`, not downloaded.
5. Verify browser search, markers, popups, status text, and CORS against the deployed API URL.
6. Check logs for failures such as OCM 403 responses, missing environment variables, timeout errors, and DynamoDB float-type errors.

## Completion rules

- Complete the requested TODOs surgically; do not silently replace them with unrelated architecture.
- Update directly related README or serverless documentation if configuration or commands change.
- Preserve the user's existing uncommitted changes, especially partial infrastructure edits.
- Never print or add an API key, AWS credential, or contents of `.env` to source or logs.
- If a required resource or TODO dependency is not deployed yet, explain the exact dependency and do not claim the feature is working.
