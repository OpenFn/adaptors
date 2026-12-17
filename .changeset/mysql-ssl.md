---
'@openfn/language-mysql': minor
---

Add SSL/TLS support via `ssl: true`, with optional `ca`, `cert`, `key` and
`allowSelfSignedCert`. Connection errors now read
`Unable to connect to database: <reason>` and carry the original error as
`cause`.
