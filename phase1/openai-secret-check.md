# OpenAI staging secret check

This file exists only to trigger the staging deployment workflow after the repository secret was configured. It contains no credentials.


Staging deployment check: CORS allowlist includes https://sourcinghub-staging.sourcinghub.workers.dev. No credentials are stored in this file.

Automated staging smoke test added: verifies /api/health and sends one minimal Bengali greeting to /api/chat after deployment. No API credentials or response text are written to the repository.

Smoke-test diagnostics updated to report HTTP/provider status without exposing response contents or secrets.

Staging API diagnostic now records only OpenAI HTTP status and safe error category (code/type), never raw error text or credentials.
