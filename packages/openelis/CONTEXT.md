# OpenELIS adaptor

Vocabulary for jobs and code that talk to an OpenELIS Global instance.

## Language

**REST API**:
OpenELIS's own JSON API, reached through the `http.*` namespace.
_Avoid_: legacy API, OpenELIS API (ambiguous: both APIs are OpenELIS's)

**FHIR API**:
OpenELIS's FHIR R4 API on the same host and credential as the REST API, reached through the `fhir.*` namespace.

**Search Bundle**:
The FHIR `Bundle` returned by a search. Its `entry[]` holds the matching resources, possibly split across several pages.

**Page**:
One response in a paged search. Each page is a Search Bundle holding a slice of the results.

**Next link**:
The `link` with `relation: "next"` on a Page. It points to the following Page. When it is missing, the search is complete.

**Full result set**:
Every Page of a search merged into one Search Bundle. This is what `fhir.get` returns unless the caller asks for one specific Page.

## Relationships

- A **Search Bundle** is split into one or more **Pages**, chained by **Next links**.
- The **REST API** and **FHIR API** share one credential and one base URL; only the path prefix differs.

## Flagged ambiguities

- "accumulates `entry[]` into `state.data`" (from the issue) could mean "an array of entries" or "a merged Bundle". Resolved: `state.data` is the **Full result set** as a single Search Bundle.
