---
'@openfn/language-chatgpt': patch
---

Fix `baseUrl` being ignored: a `baseUrl` set in the credential was not passed to the OpenAI client, so requests always went to `api.openai.com`. If you have a credential with a Base URL set, check it is correct: it will now be used.
