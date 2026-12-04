<dl>
<dt>
    <a href="#bulk">bulk(type, data, params)</a></dt>
<dt>
    <a href="#fetchreportdata">fetchReportData(reportId, params, postUrl)</a></dt>
<dt>
    <a href="#get">get(path, [params], [callback])</a></dt>
<dt>
    <a href="#getresource">getResource(resourceType, id, [options])</a></dt>
<dt>
    <a href="#list">list(resourceType, options)</a></dt>
<dt>
    <a href="#post">post(path, data, [params], [callback])</a></dt>
<dt>
    <a href="#request">request(method, path, body, params)</a></dt>
<dt>
    <a href="#submit">submit(data)</a></dt>
<dt>
    <a href="#submitxls">submitXls(data, params)</a></dt>
</dl>

This adaptor exports the following namespaced functions:

<dl>
<dt>
    <a href="#http_get">http.get(path, [params], [callback])</a>
</dt>

<dt>
    <a href="#http_post">http.post(path, data, [params])</a>
</dt>

<dt>
    <a href="#http_request">http.request(method, path, body, params)</a>
</dt>
</dl>


This adaptor exports the following from common:
<dl>
<dt>
    <a href="/adaptors/packages/common-docs#alterstate">alterState</a>
</dt>
<dt>
    <a href="/adaptors/packages/common-docs#arraytostring">arrayToString()</a>
</dt>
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
    <a href="/adaptors/packages/common-docs#sourcevalue">sourceValue()</a>
</dt></dl>

## Functions
### bulk

<p><code>bulk(type, data, params) ⇒ Operation</code></p>


Bulk upload data to CommCare for case-data or lookup-table. Accepts an array of objects, converts them into
an XLS representation, and uploads.


| Param | Type | Description |
| --- | --- | --- |
| type | <code>&#x27;case-data&#x27;</code> \| <code>&#x27;lookup-table&#x27;</code> | The type of data being processed. |
| data | <code>Object</code> \| <code>Array.&lt;Object&gt;</code> | An object or an array of objects to upload. - If type is `'case-data'`, this should be an object array of objects. - If type is `'lookup-table'`, this should be an object. |
| params | <code>Object</code> | Input parameters, see [CommCare docs](https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2143946459/Bulk+Upload+Case+Data) for case-data and [Commcare Docs](https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2143946023/Bulk+upload+Lookup+Tables) for lookup-table. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Upload a single row of a case-data resource
```js
bulk('case-data', [{ name: 'Mamadou', phone: '000000' }], {
  case_type: 'student',
  search_field: 'external_id',
  create_new_cases: 'on',
});
```
**Example:** Upload a single row of a lookup-table resource
```js
bulk(
  'lookup-table',
  {
    types: [
      {
        'DELETE(Y/N)': 'N',
        table_id: 'fruit',
        'is_global?': 'yes',
        'field 1': 'type',
        'field 2': 'name',
      },
    ],
    fruit: [
      {
        UID: '',
        'DELETE(Y/N)': 'N',
        'field:type': 'citrus',
        'field:name': 'Orange',
      },
    ],
  },
  { replace: false }
);
```

* * *

### fetchReportData

<p><code>fetchReportData(reportId, params, postUrl) ⇒ Operation</code></p>


Make a GET request to CommCare's Reports API (v0.5) and POST the response somewhere else.


| Param | Type | Description |
| --- | --- | --- |
| reportId | <code>String</code> | API name of the report. |
| params | <code>Object</code> | Input parameters for the request, see [CommCare v0.5 docs](https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2143957341/Download+Report+Data). |
| postUrl | <code>String</code> | URL to which the response object will be posted. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Get 10 records from a report and post them to example.com. Equivalent to `/a/domain/api/v0.5/configurablereportdata/abcde?limit=10`
```js
fetchReportData(
  "abcde",
  { limit: 10 },
  "https://www.example.com/api/"
)
```

* * *

### get

<p><del><code>get(path, [params], [callback]) ⇒ Operation</code></del></p>

***This function only works against CommCare's legacy v0.5 API (path: `/a/domain/api/v0.5/...`).
For current CommCare APIs, use [#http_get](#http_get) instead.***


Make a GET request to CommCare's legacy v0.5 API.
You can pass Commcare query parameters as an object of key value pairs, which will map to parameters
in the URL.
The response body will be returned to `state.data` as JSON.
Paginated responses will be fully downloaded and returned as a single array, _unless_ an `offset` is passed.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to a v0.5 resource (e.g. `case`, `form`) |
| [params] | <code>Object</code> | Input parameters for the request. These vary by endpoint, see [CommCare v0.5 docs](https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2143957366/Data+APIs). |
| [callback] | <code>function</code> | Optional callback function. Invoked once per page of data retrieved. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Get a resource by Id. Equivalent to GET `/a/domain/api/v0.5/case/12345`
```js
get("/case/12345")
```
**Example:** Get a resource with exactly 20 items. Equivalent to `/a/domain/api/v0.5/case?offset=0&limit=20`
```js
get("/case", { offset:0, limit: 20 })
```
**Example:** Get all items in a resource, and add them to state. Equivalent to `/a/domain/api/v0.5/case`
```js
get("/case", {}, (state) => {
  state.cases.push(...state.data) // adds all cases to the cases array
  return state;
})
```

* * *

### getResource

<p><code>getResource(resourceType, id, [options]) ⇒ Operation</code></p>


Fetch one or more resources from CommCare by ID. Accepts a single ID string
or an array of IDs; when an array is provided, requests are issued in
parallel and results are returned in the same order as the input.


| Param | Type | Description |
| --- | --- | --- |
| resourceType | <code>string</code> | The CommCare resource to fetch (e.g. `case`, `location`). |
| id | <code>string</code> \| <code>Array.&lt;string&gt;</code> | Resource ID, or array of IDs to fetch in parallel. |
| [options] | [<code>GetResourceOptions</code>](#getresourceoptions) | Configuration options for the request. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Fetch a single case by ID
```js
getResource('case', '30517b8d62db4e37ab62c08ad94df10f');
```
**Example:** Fetch an array of case IDs
```js
getResource('case', ['abc', 'def', 'ghi', 'jkl']);
```

* * *

### list

<p><code>list(resourceType, options) ⇒ Operation</code></p>


List resources from CommCare.


| Param | Type | Description |
| --- | --- | --- |
| resourceType | <code>string</code> | The CommCare resource to list (e.g. `case`, `location`). |
| options | [<code>ListOptions</code>](#listoptions) | Request options and query parameters. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** List all locations in the project
```js
list('location');
```
**Example:** Get the first 1000 cases
```js
list('case', { limit: 1000 });
```
**Example:** Get the first 1001 cases, requesting 1000 per page (two requests)
```js
list('case', { limit: 1001, pageSize: 1000 });
```
**Example:** Filter cases by type
```js
list('case', { case_type: 'household' });
```
**Example:** Fetch cases modified after a given timestamp
```js
list('case', { indexed_on_start: '2025-01-01T00:00:00' });
```
**Example:** List forms submitted by a specific user
```js
list('form', { user_id: '30517b8d62db4e37ab62c08ad94df10f' });
```
**Example:** Explicitly set the results key
```js
list('case', { resultsKey: 'cases', limit: 100 });
```

* * *

### post

<p><del><code>post(path, data, [params], [callback]) ⇒ Operation</code></del></p>

***This function only works against CommCare's legacy v0.5 API (path: `/a/domain/api/v0.5/...`).
For current CommCare APIs, use [#http_post](#http_post) instead.***


Make a POST request to CommCare's legacy v0.5 API.
You can pass Commcare body data as a JSON object.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to a v0.5 resource (e.g. `user`, `case`) |
| data | <code>object</code> | Object or JSON to create a resource |
| [params] | <code>Object</code> | Optional request params |
| [callback] | <code>function</code> | Optional callback to handle the response |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Create a user resource. Equivalent to `/a/domain/api/v0.5/user`
```js
post("/user", { "username":"test", "password":"somepassword" })
```

* * *

### request

<p><del><code>request(method, path, body, params) ⇒ Operation</code></del></p>

***Use [#http_request](#http_request) instead.***


Make a general HTTP request against the CommCare server.


| Param | Type | Description |
| --- | --- | --- |
| method | <code>string</code> | HTTP method to use |
| path | <code>string</code> | Path to resource |
| body | <code>object</code> | Object which will be attached to the body |
| params | <code>object</code> | An object of query parameters to be encoded into the URL |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Get a resource at a v0.5 path
```js
request("GET", "/a/asri/api/v0.5/case");
```
**Example:** Get a resource using query parameters
```js
request("GET", "/a/asri/api/v0.5/case", {}, { offset:0, limit: 20 })
```

* * *

### submit

<p><code>submit(data) ⇒ Operation</code></p>


Submit forms to CommCare. Use this to send forms directly to Commcare REST API. Accepts an array of JSON
objects, converts them into XML, and submits to CommCare as an x-form.


| Param | Type | Description |
| --- | --- | --- |
| data | <code>Object</code> | The form as a JSON object |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Submit a form resource.
```js
submit(
 fields(
   field('@', state => ({
     xmlns: `http://openrosa.org/formdesigner/${state.formId}`,
   })),
   field('question1', state => state.data.answer1),
   field('question2', state => state.data.answer2)
 )
);
```

* * *

### submitXls

<p><code>submitXls(data, params) ⇒ Operation</code></p>


Bulk upload data to CommCare. Use this to send multiple items for a single resource at once to Commcare. It accepts an array of objects, converts them into
an XLS representation, and uploads.


| Param | Type | Description |
| --- | --- | --- |
| data | <code>array</code> | Array of objects to upload |
| params | <code>Object</code> | Input parameters, see [CommCare docs](https://dimagi.atlassian.net/wiki/spaces/commcarepublic/pages/2143946459/Bulk+Upload+Case+Data). |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Upload a single row of data for a resource.
```js
submitXls([{ name: 'Mamadou', phone: '000000' }], {
  case_type: 'student',
  search_field: 'external_id',
  create_new_cases: 'on',
});
```

* * *


## http

These functions belong to the http namespace.
### http.get {#http_get}

<p><code>get(path, [params], [callback]) ⇒ Operation</code></p>


Make a GET request to CommCare. Use this to retrieve resources directly from the CommCare REST API.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to resource. Relative paths are prefixed with `/a/[domain]/api/`; paths starting with `/` are used as-is. |
| [params] | <code>Object</code> | Query parameters to append to the URL. All keys except `params.paginate` are sent as query strings (e.g. `{ case_type: 'patient' }` becomes `?case_type=patient`). Set `params.paginate` to `true` to enable automatic pagination. |
| [callback] | <code>function</code> | Optional per-page callback. When provided alongside `params.paginate`, each page's records are passed as `state.data` and the full dataset is NOT accumulated. `state.data` will be `{}` when the operation completes. |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Get cases using the v1 API (prefixed with /a/[domain]/api/)
```js
http.get('case/v1');
```
**Example:** Filter cases by type using query parameters
```js
http.get('case/v1', { case_type: 'patient', limit: 100 });
```
**Example:** Paginate all results into state.data
```js
http.get('case/v2', { paginate: true });
```
**Example:** Stream each page to a callback without accumulating in memory
```js
http.get('case/v2', { paginate: true }, state => {
  console.log(state.data); // one page at a time
  return state;
});
```

* * *


### http.post {#http_post}

<p><code>post(path, data, [params]) ⇒ Operation</code></p>


Make a POST request to CommCare. Use this to send resources directly to Commcare REST API.
You can pass CommCare body data as a JSON object.


| Param | Type | Description |
| --- | --- | --- |
| path | <code>string</code> | Path to resource. Relative paths are prefixed with `/a/[domain]/api/`; paths starting with `/` are used as-is. |
| data | <code>object</code> | Object or JSON to create a resource |
| [params] | <code>Object</code> | Optional request params |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Post to the V2 case API with JSON data (prefixed with /a/[domain]/api/)
```js
http.post('case/v2', {
  case_type: 'patient',
  case_name: 'Elizabeth Harmon',
  owner_id: '20cc9dda-b90a-4af3-aa3d-fc67184e73ef',
  properties: { dob: '1948-11-02' },
});
```

* * *


### http.request {#http_request}

<p><code>request(method, path, body, params) ⇒ Operation</code></p>


Make a general HTTP request against the CommCare server. Use this to make any request to CommCare REST API.


| Param | Type | Description |
| --- | --- | --- |
| method | <code>string</code> | HTTP method to use |
| path | <code>string</code> | Path to resource |
| body | <code>object</code> | Object which will be attached to the body |
| params | <code>object</code> | An object of query parameters to be encoded into the URL |

This operation writes the following keys to state:

| State Key | Description |
| --- | --- |
| data | The response body (as JSON) |
| response | The HTTP response from the CommCare server (excluding the body) |
| references | An array of all previous data objects used in the Job |

**Example:** Get cases using the v1 API (prefixed with /a/[domain]/api/)
```js
http.request('GET', 'case/v1');
```

* * *


##  Interfaces

### GetResourceOptions

Options provided to the `getResource()` operation.


**Properties**

| Name | Type | Description |
| --- | --- | --- |
| [params] | <code>Object</code> | HTTP query parameters passed through to CommCare. |
| [headers] | <code>Object</code> | Additional HTTP request headers. |


* * *

### ListOptions

List Operation Options. Any keys not listed here will be appended to the request's query parameters.


**Properties**

| Name | Type | Description |
| --- | --- | --- |
| [resultsKey] | <code>string</code> | Key in the response body that holds the records. Auto-detected if not set |
| [limit] | <code>number</code> | Maximum total number of records to return. |
| [pageSize] | <code>number</code> | Number of records to request from CommCare per page. |
| [apiVersion] | <code>string</code> | REST API version to use for the request. Falls back to v2 if not declared |
| [headers] | <code>Object</code> | Additional HTTP request headers |


* * *

