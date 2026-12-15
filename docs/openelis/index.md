
This adaptor exports the following namespaced functions:

<dl>
<dt>
    <a href="#fhir_create">fhir.create(path, resource, [options])</a>
</dt>

<dt>
    <a href="#fhir_get">fhir.get(path, [query])</a>
</dt>

<dt>
    <a href="#fhir_request">fhir.request(method, path, [body], [options])</a>
</dt>

<dt>
    <a href="#fhir_update">fhir.update(path, resource, [options])</a>
</dt>

<dt>
    <a href="#http_get">http.get(path, options)</a>
</dt>

<dt>
    <a href="#http_post">http.post(path, body, options)</a>
</dt>

<dt>
    <a href="#http_request">http.request(method, path, body, options)</a>
</dt>
</dl>


This adaptor exports the following from common:
<dl>
<dt>
    <a href="/adaptors/packages/common-docs#as">as()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#combine">combine()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#cursor">cursor()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#datapath">dataPath()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#datavalue">dataValue()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#datefns">dateFns</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#each">each()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#field">field()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#fields">fields()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#fn">fn()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#fnif">fnIf()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#group">group()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#lastreferencevalue">lastReferenceValue()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#log">log()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#map">map()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#merge">merge()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#scrubemojis">scrubEmojis()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#sourcevalue">sourceValue()</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#util">util</a>
</dt></dl>


## fhir

These functions belong to the fhir namespace.
### fhir.create {#fhir_create}

<p><code>create(path, resource, [options]) ⇒ Operation</code></p>


Create a resource with a POST request to the OpenELIS FHIR API.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Resource type, eg `Observation` |
| resource | <code>object</code> | The FHIR resource to create |
| [options] | [<code>FhirRequestOptions</code>](#fhirrequestoptions) | Optional request options, eg extra headers |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link` |
| response | the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page |
| references | an array of all previous data objects used in the Job |

**Example:** Create an observation
```js
fhir.create('Observation', state => state.data.observation);
```
**Example:** Create an observation with a custom header
```js
fhir.create('Observation', state => state.data.observation, {
  headers: { Prefer: 'return=representation' },
});
```

* * *


### fhir.get {#fhir_get}

<p><code>get(path, [query]) ⇒ Operation</code></p>


Make a GET request to the OpenELIS FHIR API. Searches are auto-paginated:
every page is fetched by following the Bundle's `next` link, and all
entries are merged into a single Bundle in `state.data`. Pass
`_getpagesoffset` to fetch one specific page instead. Responses that are
not a Bundle (eg a single resource or `metadata`) are returned as-is.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to the resource, eg `Patient` or `Patient/123` |
| [query] | <code>object</code> | [FHIR search parameters](https://www.hl7.org/fhir/R4/search.html), passed through as written |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link` |
| response | the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page |
| references | an array of all previous data objects used in the Job |

**Example:** Get all patients updated since a date
```js
fhir.get('Patient', {
  _lastUpdated: 'gt2026-11-01T00:00:00Z',
  _sort: '_lastUpdated',
  _count: 50,
});
```
**Example:** Get a single patient by id
```js
fhir.get('Patient/123');
```
**Example:** Get a single page of observations, without auto-pagination
```js
fhir.get('Observation', { _count: 50, _getpagesoffset: 100 });
```

* * *


### fhir.request {#fhir_request}

<p><code>request(method, path, [body], [options]) ⇒ Operation</code></p>


Make any HTTP request to the OpenELIS FHIR API. Does not auto-paginate.


| Param | Type | Description |
| --- | --- | --- |
| method | <code>string</code> | HTTP method to use |
| path | <code>string</code> | Path to the resource |
| [body] | <code>object</code> | Request body |
| [options] | [<code>FhirRequestOptions</code>](#fhirrequestoptions) | Optional request options |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link` |
| response | the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page |
| references | an array of all previous data objects used in the Job |

**Example:** Delete an observation
```js
fhir.request('DELETE', 'Observation/123');
```
**Example:** Read the server's capability statement
```js
fhir.request('GET', 'metadata');
```

* * *


### fhir.update {#fhir_update}

<p><code>update(path, resource, [options]) ⇒ Operation</code></p>


Update a resource with a PUT request to the OpenELIS FHIR API. Include the
resource id in the path.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Resource type and id, eg `Patient/123` |
| resource | <code>object</code> | The full FHIR resource to save |
| [options] | [<code>FhirRequestOptions</code>](#fhirrequestoptions) | Optional request options, eg extra headers |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link` |
| response | the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page |
| references | an array of all previous data objects used in the Job |

**Example:** Update a patient
```js
fhir.update('Patient/123', state => state.data.patient);
```
**Example:** Update a patient with a custom header
```js
fhir.update('Patient/123', state => state.data.patient, {
  headers: { 'If-Match': 'W/"1"' },
});
```

* * *


## http

These functions belong to the http namespace.
### http.get {#http_get}

<p><code>get(path, options) ⇒ Operation</code></p>


Make a GET request to an OpenELIS instance


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to resource |
| options | [<code>RequestOptions</code>](#requestoptions) | Optional request options |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body |
| response | the response from the HTTP server, including headers, statusCode, body, etc |
| references | an array of all previous data objects used in the Job |

**Example:** Get all orders in progress
```js
http.get('home-dashboard/ORDERS_IN_PROGRESS');
```
**Example:** Get all orders ready for validation
```js
http.get('home-dashboard/ORDERS_READY_FOR_VALIDATION');
```
**Example:** Get all the reasons why a lab order could be referred
```js
http.get('referral-reasons');
```

* * *


### http.post {#http_post}

<p><code>post(path, body, options) ⇒ Operation</code></p>


Make a POST request to an OpenELIS instance


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to resource |
| body | <code>object</code> | Object which will be attached to the POST body |
| options | [<code>RequestOptions</code>](#requestoptions) | Optional request options |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body |
| response | the response from the HTTP server, including headers, statusCode, body, etc |
| references | an array of all previous data objects used in the Job |

**Example:** Validate results for a lab order
```js
http.post('AccessionValidation', {
    "formName": "ResultValidationForm",
    "formMethod": "POST",
    "cancelAction": "Home",
    "submitOnCancel": false,
    "cancelMethod": "POST",
    "searchFinished": true,
    "paging": {
        "totalPages": "1",
        "currentPage": "1",
        "searchTermToPage": [
            {
                "id": "25RSH00005L",
                "value": "1"
            }
        ]
    },
    "currentDate": "",
    "resultList": [
        {
            "id": 4,
            <more details>
        }
    ],
    "testSection": "",
    "accessionNumber": "25RSH00005L",
    "testDate": "",
    "testName": "",
    "testSections": [
        {
            "id": "56",
            "value": "Biochemistry"
        }
    ],
    "testSectionsByName": [
        {
            "id": "56",
            "value": "Biochemistry"
        }
    ],
    "displayTestSections": true
});
```
**Example:** Add results to an order
```js
http.post('LogbookResults', {
    "formName": "LogbookResultsForm",
    "formMethod": "POST",
    "cancelAction": "Home",
    "submitOnCancel": false,
    "cancelMethod": "POST",
    "paging": {
        "totalPages": "1",
        "currentPage": "1",
        "searchTermToPage": [
            {
                "id": "DEV01260000000000003",
                "value": "1"
            }
        ]
    },
    "accessionNumber": "DEV01260000000000003",
    "singlePatient": false,
    "currentDate": "09/02/2026",
    "displayTestMethod": true,
    "displayTestKit": false,
    "testResult": [
        {
            "id": "0",
            <more details>
        }
    ],
    "inventoryItems": [],
    "hivKits": [],
    "syphilisKits": [],
    "type": "",
    "displayMethods": true,
    "testSectionId": "",
    "displayTestSections": true,
    "searchByRange": false,
    "searchFinished": true
});
```

* * *


### http.request {#http_request}

<p><code>request(method, path, body, options) ⇒ Operation</code></p>


Make a general HTTP request


| Param | Type | Description |
| --- | --- | --- |
| method | <code>string</code> | HTTP method to use |
| path | <code>string</code> | Path to resource |
| body | <code>object</code> | Object which will be attached to the POST body |
| options | [<code>RequestOptions</code>](#requestoptions) | Optional request options |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | the parsed response body |
| response | the response from the HTTP server, including headers, statusCode, body, etc |
| references | an array of all previous data objects used in the Job |

**Example:** Edit an existing patient's information
```js
http.request('POST', 'PatientManagement', {
    "patientUpdateStatus": "UPDATE",
    "nationalId": "1234567892",
    "subjectNumber": "1234567892",
    "lastName": "Lazic",
    "firstName": "Aleksa",
    "streetAddress": "",
    "city": "",
    "primaryPhone": "+255-45-89-63-21",
    "gender": "F",
    "birthDateForDisplay": "13/08/2000",
    "commune": "",
    "education": "",
    "maritialStatus": "",
    "nationality": "",
    "healthDistrict": "",
    "healthRegion": "",
    "otherNationality": "",
    "patientContact": {
        "person": {
            "firstName": "",
            "lastName": "",
            "primaryPhone": "",
            "email": "",
            "lastupdated": 1764586121386,
            "id": "409"
        },
        "lastupdated": 1764536400000,
        "id": "200",
        "patientId": "202"
    },
    "patientPK": "202",
    "guid": "c7e48932-2ed8-440a-9312-b68112e3873f",
    "aka": "",
    "mothersName": "",
    "mothersInitial": "",
    "addressDepartment": "",
    "insuranceNumber": "",
    "occupation": "",
    "readOnly": false,
    "stnumber": ""
});
```

* * *


##  Interfaces

### FhirRequestOptions

Options provided to a FHIR request


**Properties**

| Name | Type | Description |
| --- | --- | --- |
| query | <code>object</code> | An object of query parameters to be encoded into the URL. |
| headers | <code>object</code> | An object of headers to append to the request. Overrides the default `application/fhir+json` content-type and accept headers. |
| parseAs | <code>string</code> | Parse the response body as json, text or stream. Defaults to json. |


* * *

### FhirState

State object returned by FHIR operations


**Properties**

| Name | Description |
| --- | --- |
| data | the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link` |
| response | the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page |
| references | an array of all previous data objects used in the Job |


* * *

### HttpState

State object


**Properties**

| Name | Description |
| --- | --- |
| data | the parsed response body |
| response | the response from the HTTP server, including headers, statusCode, body, etc |
| references | an array of all previous data objects used in the Job |


* * *

### RequestOptions

Options provided to the HTTP request


**Properties**

| Name | Type | Description |
| --- | --- | --- |
| body | <code>object</code> \| <code>string</code> | body data to append to the request. JSON will be converted to a string (but a content-type header will not be attached to the request). |
| query | <code>object</code> | An object of query parameters to be encoded into the URL. |
| headers | <code>object</code> | An object of headers to append to the request. |
| parseAs | <code>string</code> | Parse the response body as json, text or stream. By default will use the response headers. |


* * *

