# @openfn/language-openelis

## 1.2.0 - 15 December 2026

### Minor Changes

- 8d89278: Add a `fhir` namespace (`fhir.get`, `fhir.create`, `fhir.update`,
  `fhir.request`) for the OpenELIS FHIR R4 API. `fhir.get` auto-paginates
  searches and returns the full result set as one Bundle; pass `_getpagesoffset`
  to fetch a single page.

## 1.1.4 - 23 November 2026

### Patch Changes

- Updated dependencies \[df9ca6c]
  - @openfn/language-common@3.3.6

## 1.1.3 - 03 September 2026

### Patch Changes

- fd1b2be: Security update
- Updated dependencies \[654026d]
- Updated dependencies \[fd1b2be]
  - @openfn/language-common@3.3.5

## 1.1.2 - 30 June 2026

### Patch Changes

- c5f8728: Update undici dependency
- Updated dependencies \[c5f8728]
  - @openfn/language-common@3.3.4

## 1.1.1 - 27 May 2026

### Patch Changes

- Updated dependencies \[5276a86]
  - @openfn/language-common@3.3.3

## 1.1.0 - 21 May 2026

### Minor Changes

- bf26881: export `log` function from common

## 1.0.4 - 20 May 2026

### Patch Changes

- Updated dependencies \[9d1e1ae]
  - @openfn/language-common@3.3.2

## 1.0.3 - 07 April 2026

### Patch Changes

- add9748: Update dependencies (undici)
- Updated dependencies \[add9748]
- Updated dependencies \[a9b7597]
  - @openfn/language-common@3.3.1

## 1.0.2 - 30 March 2026

### Patch Changes

- Updated dependencies \[295655f]
  - @openfn/language-common@3.3.0

## 1.0.1 - 24 February 2026

### Patch Changes

- 856f85c: Security updates
- Updated dependencies \[856f85c]
  - @openfn/language-common@3.2.3

## 1.0.0 - 18 February 2026

Initial release.

Created http helper functions: `http.get`, `http.post` and a generic function
`http.request`
