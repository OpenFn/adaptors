---
'@openfn/language-openelis': minor
---

Add a `fhir` namespace (`fhir.get`, `fhir.create`, `fhir.update`,
`fhir.request`) for the OpenELIS FHIR R4 API. `fhir.get` auto-paginates
searches and returns the full result set as one Bundle; pass `_getpagesoffset`
to fetch a single page.
