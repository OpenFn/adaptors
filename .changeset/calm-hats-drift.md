---
'@openfn/language-claude': patch
---

Fix `baseUrl` being ignored: a `baseUrl` set in the credential was not passed to the Anthropic client, so requests always went to `api.anthropic.com`. If you have a credential with a Base URL set, check it is correct: it will now be used.
