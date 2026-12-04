import { expect } from 'chai';
import { enableMockClient } from '@openfn/language-common/util';
import {
  execute,
  submitXls,
  get,
  post,
  request,
  bulk,
  getResource,
  list,
  fetchReportData,
} from '../src/index.js';

const hostUrl = 'http://example.commcare.com';
const testServer = enableMockClient(hostUrl, {
  maxRedirections: 1,
});
const domain = 'my-domain';
const app = 'my-app';

const defaultObjects = [
  { case_id: '1' },
  { case_id: '2' },
  { case_id: '3' },
  { case_id: '4' },
  { case_id: '5' },
  { case_id: '6' },
];

const configuration = {
  hostUrl,
  domain,
  appId: app,
  username: 'user',
  password: 'password',
};
const paginatedResponse = (offset = 0, limit, objects = defaultObjects) => {
  const next =
    offset + limit < objects.length ? `offset=${offset + limit}&limit=1` : null;

  return {
    meta: {
      limit: limit,
      next: next,
      offset: offset,
      total_count: objects.length,
    },
    objects: objects.slice(offset, limit + offset),
  };
};

const cursorResponse = (objects, cursor, nextCursor, resultsKey = 'cases') => {
  const nextUrl = nextCursor
    ? `${hostUrl}/a/${domain}/api/case/v2?cursor=${nextCursor}`
    : null;

  return {
    [resultsKey]: objects,
    matching_records: objects.length,
    next: nextUrl,
  };
};

describe('paginatedResponse', () => {
  it('should handle offset=0 limit=1', () => {
    const result = paginatedResponse(0, 1);
    expect(result).to.eql({
      meta: {
        limit: 1,
        offset: 0,
        total_count: 6,
        next: 'offset=1&limit=1',
      },
      objects: [{ case_id: '1' }],
    });
  });

  it('should handle offset=3 limit=3', () => {
    const result = paginatedResponse(3, 3);
    expect(result.meta).to.eql({
      limit: 3,
      offset: 3,
      total_count: 6,
      next: null,
    });
    expect(result.objects.length).to.equal(3);
  });
  it('should handle offset=5 limit=1', () => {
    const result = paginatedResponse(5, 1);
    expect(result.meta).to.eql({
      limit: 1,
      offset: 5,
      total_count: 6,
      next: null,
    });
    expect(result.objects.length).to.equal(1);
  });

  it('should handle offset=0 limit=6', () => {
    const result = paginatedResponse(0, 6);
    expect(result.meta).to.eql({
      limit: 6,
      offset: 0,
      total_count: 6,
      next: null,
    });
    expect(result.objects.length).to.equal(6);
  });
  it('should handle offset=5 limit=12', () => {
    const result = paginatedResponse(5, 12);
    expect(result.meta).to.eql({
      limit: 12,
      offset: 5,
      total_count: 6,
      next: null,
    });
    expect(result.objects.length).to.equal(1);
  });
});

describe('execute', () => {
  it('executes each operation in sequence', done => {
    let state = {
      data: {},
      configuration: {},
    };
    let operations = [
      state => {
        return { counter: 1 };
      },
      state => {
        return { counter: 2 };
      },
      state => {
        return { counter: 3 };
      },
    ];

    execute(...operations)(state)
      .then(finalState => {
        expect(finalState).to.eql({ counter: 3 });
      })
      .then(done)
      .catch(done);
  });

  it('assigns references, data to the initialState', () => {
    let state = {
      data: {},
      configuration: {},
    };

    let finalState = execute()(state);

    execute()(state).then(finalState => {
      expect(finalState).to.eql({
        references: [],
        data: null,
      });
    });
  });
});

describe('SubmitXls', () => {
  it('should submit JSON as an xls file', async () => {
    let formdata;

    testServer
      .intercept({
        path: `/a/${domain}/importer/excel/bulk_upload_api/`,
        method: 'POST',
      })
      .reply(200, req => {
        // save out the form data that was upladed
        formdata = req.body;

        // simulate a return from commcare
        return { code: 200, message: 'success' };
      });

    const state = { configuration };

    const { data } = await execute(
      submitXls([{ name: 'Mamadou', phone: '000000' }], {
        case_type: 'student',
        search_field: 'external_id',
        create_new_cases: 'on',
      })
    )(state);

    // The response  should be on state.data
    expect(data.code).to.equal(200);
    expect(data.message).to.equal('success');

    // And the adaptor should have uploaded a reasonable looking formdata object
    expect(formdata.get('case_type')).to.not.be.undefined;
    expect(formdata.get('case_type')).to.equal('student');
    expect(formdata.get('search_field')).to.equal('external_id');
    expect(formdata.get('create_new_cases')).to.equal('on');
  });
});

describe('getCases', () => {
  it('should fetch cases', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/case`,
        method: 'GET',
      })
      .reply(200, () => {
        return {
          meta: {
            limit: 1,
            next: null,
            offset: 0,
            previous: null,
            total_count: 1,
          },
          objects: [
            {
              case_id: '12345',
              closed: false,
              closed_by: null,
              date_closed: null,
              date_modified: 'xxxxx',
              domain: `${domain}`,
              id: '12345',
              indexed_on: 'xxxxx',
              indices: {},
              opened_by: 'xxxxx',
              properties: {
                Children_alive: 'no',
                Last_menstrual_period: 'xxxx',
                Total_children: '',
                case_name: 'Jane',
                case_type: 'pregnancy',
                date_opened: 'xxxxx',
                external_id: null,
                feeling_sick: 'No',
                owner_id: 'xxxxxx',
                village_name: 'Somewhere',
              },
              resource_uri: '',
              server_date_modified: 'xxxxx',
              server_date_opened: 'xxxxx',
              user_id: 'xxxxx',
              xform_ids: ['xxxx'],
            },
          ],
        };
      });

    const state = { configuration };

    const { data, response } = await execute(get('case'))(state);

    expect(data.length).to.equal(1);
    expect(data[0]).to.haveOwnProperty('case_id');
    expect(response.meta.limit).to.equal(1);
  });
  it('should fetch a single case', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/case/12345`,
        method: 'GET',
      })
      .reply(200, () => {
        return {
          case_id: '12345',
          closed: false,
          closed_by: null,
          date_closed: null,
          date_modified: 'xxxxx',
          domain: `${domain}`,
          id: '12345',
          indexed_on: 'xxxxx',
          indices: {},
          opened_by: 'xxxxx',
          properties: {
            Children_alive: 'no',
            Last_menstrual_period: 'xxxx',
            Total_children: '',
            case_name: 'Jane',
            case_type: 'pregnancy',
            date_opened: 'xxxxx',
            external_id: null,
            feeling_sick: 'No',
            owner_id: 'xxxxxx',
            village_name: 'Somewhere',
          },
          resource_uri: '',
          server_date_modified: 'xxxxx',
          server_date_opened: 'xxxxx',
          user_id: 'xxxxx',
          xform_ids: ['xxxx'],
        };
      });

    const state = { configuration };

    const { data } = await execute(get('case/12345'))(state);
    expect(data.case_id).to.equal('12345');
    expect(data.properties.case_type).to.equal('pregnancy');
  });

  it('should fetch cases and call the callback', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/case`,
        method: 'GET',
      })
      .reply(200, () => {
        return {
          meta: {
            limit: 1,
            next: null,
            offset: 0,
            previous: null,
            total_count: 1,
          },
          objects: [
            {
              case_id: '12345',
              closed: false,
              closed_by: null,
              date_closed: null,
              date_modified: 'xxxxx',
              domain: `${domain}`,
              id: '12345',
              indexed_on: 'xxxxx',
              indices: {},
              opened_by: 'xxxxx',
              properties: {
                Children_alive: 'no',
                Last_menstrual_period: 'xxxx',
                Total_children: '',
                case_name: 'Jane',
                case_type: 'pregnancy',
                date_opened: 'xxxxx',
                external_id: null,
                feeling_sick: 'No',
                owner_id: 'xxxxxx',
                village_name: 'Somewhere',
              },
              resource_uri: '',
              server_date_modified: 'xxxxx',
              server_date_opened: 'xxxxx',
              user_id: 'xxxxx',
              xform_ids: ['xxxx'],
            },
          ],
        };
      });

    const state = { configuration };
    let callbackArg;
    const callback = state => {
      callbackArg = state;
      return state;
    };

    await execute(get('case', {}, callback))(state);
    expect(callbackArg.data).to.deep.equal([
      {
        case_id: '12345',
        closed: false,
        closed_by: null,
        date_closed: null,
        date_modified: 'xxxxx',
        domain: `${domain}`,
        id: '12345',
        indexed_on: 'xxxxx',
        indices: {},
        opened_by: 'xxxxx',
        properties: {
          Children_alive: 'no',
          Last_menstrual_period: 'xxxx',
          Total_children: '',
          case_name: 'Jane',
          case_type: 'pregnancy',
          date_opened: 'xxxxx',
          external_id: null,
          feeling_sick: 'No',
          owner_id: 'xxxxxx',
          village_name: 'Somewhere',
        },
        resource_uri: '',
        server_date_modified: 'xxxxx',
        server_date_opened: 'xxxxx',
        user_id: 'xxxxx',
        xform_ids: ['xxxx'],
      },
    ]);
  });
});

describe('get', () => {
  it('should fetch the next page if the response has a meta.next property', async () => {
    const objects = [
      { case_id: '123' },
      { case_id: '456' },
      { case_id: '789' },
    ];

    let callCount = 0;

    testServer
      .intercept({
        path: /\/a\/my-domain\/api\/v0\.5\/case/,
        method: 'GET',
      })
      .reply(200, req => {
        callCount++;
        return paginatedResponse(req.query.offset, 1, objects);
      })
      .times(3);

    const state = { configuration };

    const { data, response } = await execute(get('case'))(state);
    expect(callCount).to.equal(3);
    expect(data.length).to.equal(3);
    expect(response.meta.limit).to.equal(1);
    expect(response.meta.offset).to.equal(2);
  });

  it('should call the callback once per page', async () => {
    const objects = [
      { case_id: '123' },
      { case_id: '456' },
      { case_id: '789' },
    ];

    testServer
      .intercept({
        path: /\/a\/my-domain\/api\/v0\.5\/case/,
        method: 'GET',
      })
      .reply(200, req => {
        return paginatedResponse(req.query.offset, 1, objects);
      })
      .times(3);

    const state = { configuration };

    let callbackArgCount = 0;
    const callback = state => {
      callbackArgCount++;
      return state;
    };

    const { data, response } = await execute(get('case', {}, callback))(state);

    expect(callbackArgCount).to.deep.equal(3);

    expect(data.length).to.equal(3);
    expect(response.meta.limit).to.equal(1);
    expect(response.meta.offset).to.equal(2);
  });

  it('should not add limit and offset to the parameters of the first request if the user does not pass them', async () => {
    testServer
      .intercept({
        // This will fail if query params are added to the url
        path: '/a/my-domain/api/v0.5/case',
        method: 'GET',
      })
      .reply(200, () => {
        return {
          meta: {
            limit: 1,
            next: null,
            offset: 1,
            previous: null,
            total_count: 1,
          },
          objects: [],
        };
      });

    const state = { configuration };

    const { response } = await execute(get('case'))(state);
    expect(response.statusCode).to.equal(200);
  });

  it('should not auto-fetch if the user sets an offset', async () => {
    let callCount = 0;

    testServer
      .intercept({
        path: '/a/my-domain/api/v0.5/case',
        method: 'GET',
        query: { offset: 1 },
      })
      .reply(200, req => {
        callCount++;

        return paginatedResponse(req.query.offset, 1);
      });

    const state = { configuration };

    const { data } = await execute(get('case', { offset: 1 }))(state);
    expect(data.length).to.equal(1);
    expect(callCount).to.equal(1);
  });

  it("should respect the user's limit while paginating", async () => {
    testServer
      .intercept({
        path: /\/a\/my-domain\/api\/v0\.5\/case/,
        method: 'GET',
        query: {
          limit: 2,
        },
      })
      .reply(200, req => {
        return paginatedResponse(req.query.offset, req.query.limit);
      })
      .times(5);

    const state = { configuration };

    const callback = state => {
      expect(state.data.length).to.equal(2);
      return state;
    };

    const { data } = await execute(get('case', { limit: 2 }, callback))(state);
    expect(data.length).to.equal(6);
  });

  it('should call the callback once for a single request', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/case`,
        method: 'GET',
      })
      .reply(200, () => {
        return {
          meta: {
            limit: 1,
            next: null,
            offset: 0,
            previous: null,
            total_count: 1,
          },
          objects: { case_id: '123' },
        };
      });

    const state = { configuration };

    let callbackArgCount = 0;
    const callback = state => {
      callbackArgCount++;
      return state;
    };

    await execute(get('case', {}, callback))(state);
    expect(callbackArgCount).to.deep.equal(1);
  });
});

describe('createUser', () => {
  it('should create a user', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/user`,
        method: 'POST',
      })
      .reply(201, () => {
        // simulate a return from commcare
        return {
          id: '123456',
        };
      });

    const state = { configuration };

    const { data, response } = await execute(
      post('user', {
        username: 'person',
        password: 'per1234',
        first_name: 'Per',
        last_name: 'Son',
        default_phone_number: '+50253311399',
        email: 'person@example.org',
      })
    )(state);

    expect(data).to.haveOwnProperty('id');
    expect(response.statusCode).to.equal(201);
  });
});

describe('request', () => {
  it('makes a GET request', async () => {
    testServer
      .intercept({
        path: `/a/asri/api/v0.5/case`,
        method: 'GET',
        query: {
          offset: 1,
        },
      })
      .reply(200, () => {
        // simulate a return from commcare
        return {
          case_id: '1',
        };
      });

    const state = { configuration };

    const { data, response } = await request(
      'GET',
      '/a/asri/api/v0.5/case',
      {},
      { offset: 1 }
    )(state);

    expect(data).to.haveOwnProperty('case_id');
    expect(response.statusCode).to.equal(200);
  });
});

describe('Bulk', () => {
  it('should throw an error if type is not case-data or lookup-table', async () => {
    const state = { configuration };

    await execute(
      bulk('case-lookup-table', [{ name: 'Mamadou', phone: '000000' }], {
        case_type: 'student',
        search_field: 'external_id',
        create_new_cases: 'on',
      })
    )(state).catch(e => {
      expect(e.message).to.equal('Unrecognized type');
      expect(e.description).to.equal(
        'The type key was not recognized: case-lookup-table'
      );
      expect(e.fix).to.equal('Set type to case-data or lookup-table');
    });
  });

  it('should bulk upload case-data', async () => {
    let formdata;

    testServer
      .intercept({
        path: `/a/${domain}/importer/excel/bulk_upload_api/`,
        method: 'POST',
      })
      .reply(200, req => {
        // save out the form data that was upladed
        formdata = req.body;

        // simulate a return from commcare
        return { code: 200, message: 'success' };
      });

    const state = {
      configuration,
    };

    const { data } = await execute(
      bulk('case-data', [{ name: 'Mamadou', phone: '000000' }], {
        case_type: 'student',
        search_field: 'external_id',
        create_new_cases: 'on',
      })
    )(state);

    // The response  should be on state.data
    expect(data.code).to.equal(200);
    expect(data.message).to.equal('success');

    // And the adaptor should have uploaded a reasonable looking formdata object
    expect(formdata.get('case_type')).to.not.be.undefined;
    expect(formdata.get('case_type')).to.equal('student');
    expect(formdata.get('search_field')).to.equal('external_id');
    expect(formdata.get('create_new_cases')).to.equal('on');
  });
  it('should successfully bulk upload lookup-table data', async () => {
    let formdata;

    testServer
      .intercept({
        path: `/a/${domain}/fixtures/fixapi/`,
        method: 'POST',
      })
      .reply(200, req => {
        // save out the form data that was upladed
        formdata = req.body;

        // simulate a return from commcare
        return { code: 200, message: 'success' };
      });

    const state = {
      configuration,
    };

    const { data } = await execute(
      bulk(
        'lookup-table',
        {
          types: [
            {
              'DELETE(Y/N)': 'N',
              table_id: 'obat',
              'is_global?': 'yes',
              'field 1': 'Nama',
              'field 2': 'Satuan',
              'field 3': 'Harga',
              'field 4': 'kfa_codes',
              'field 5': 'satusehat_id',
              'field 6': 'strength',
              'field 7': 'strength_unit',
            },
          ],
          obat: [
            {
              UID: 'bb73d4706adf47308c0cb16b9df74d03',
              'DELETE(Y/N)': 'N',
              'field:Nama': 'ACARBOSE PRB BPJS 100 mg*',
              'field:Satuan': 'TABLET',
              'field:Harga': '1375',
              'field:kfa_codes': '92000372',
              'field:satusehat_id': 'TAB',
              'field:strength': '100',
              'field:strength_unit': 'mg',
            },
          ],
        },
        {
          replace: false,
        }
      )
    )(state);

    // The response  should be on state.data
    expect(data.code).to.equal(200);
    expect(data.message).to.equal('success');

    // And the adaptor should have uploaded a reasonable looking formdata object
    expect(formdata.get('replace')).to.not.be.undefined;
    expect(formdata.get('replace')).to.equal('false');
  });
});

describe('list', () => {
  it('should fetch a single page of cases', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/case/v2`,
        method: 'GET',
        query: { limit: 1000 },
      })
      .reply(200, () => cursorResponse(defaultObjects, null, null));

    const state = { configuration };
    const { data } = await execute(list('case'))(state);

    expect(data.length).to.equal(6);
    expect(data[0]).to.haveOwnProperty('case_id');
  });

  it('should follow the cursor across multiple pages', async () => {
    let callCount = 0;

    testServer
      .intercept({
        path: new RegExp(`/a/${domain}/api/case/v2`),
        method: 'GET',
      })
      .reply(200, req => {
        callCount++;
        const cursor = req.query?.cursor;
        if (!cursor) return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
        if (cursor === 'page2') return cursorResponse(defaultObjects.slice(2, 4), 'page2', 'page3');
        return cursorResponse(defaultObjects.slice(4, 6), 'page3', null);
      })
      .times(3);

    const state = { configuration };
    const { data } = await execute(list('case'))(state);

    expect(callCount).to.equal(3);
    expect(data.length).to.equal(6);
  });

  it('should stop when there is no next cursor', async () => {
    testServer
      .intercept({
        path: new RegExp(`/a/${domain}/api/case/v2`),
        method: 'GET',
      })
      .reply(200, () => cursorResponse(defaultObjects.slice(0, 2), null, null));

    const state = { configuration };
    const { data } = await execute(list('case'))(state);

    expect(data.length).to.equal(2);
  });

  it('should auto-detect the results key from the response body', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/form/v2`,
        method: 'GET',
        query: { limit: 1000 },
      })
      .reply(200, () => ({
        forms: [{ form_id: 'a' }, { form_id: 'b' }],
        matching_records: 2,
        next: null,
      }));

    const state = { configuration };
    const { data } = await execute(list('form'))(state);

    expect(data.length).to.equal(2);
    expect(data[0]).to.haveOwnProperty('form_id');
  });

  describe('limit and pageSize', () => {
    const state = { configuration };
    const casePath = new RegExp(`/a/${domain}/api/case/v2`);

    it('should send the default pageSize of 1000 as the limit', async () => {
      let sentLimit;

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          sentLimit = req.query?.limit;
          return cursorResponse(defaultObjects, null, null);
        });

      await execute(list('case'))(state);

      expect(sentLimit).to.equal(1000);
    });

    it('should use pageSize as the limit of every request', async () => {
      const limits = [];

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          limits.push(req.query?.limit);
          const cursor = req.query?.cursor;
          if (!cursor) return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
          if (cursor === 'page2') return cursorResponse(defaultObjects.slice(2, 4), 'page2', 'page3');
          return cursorResponse(defaultObjects.slice(4, 6), 'page3', null);
        })
        .times(3);

      const { data } = await execute(list('case', { pageSize: 2 }))(state);

      expect(limits).to.eql([2, 2, 2]);
      expect(data.length).to.equal(6);
    });

    it('should stop at the limit and only request what is left on the last page', async () => {
           const limits = [];

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          limits.push(req.query?.limit);
          if (!req.query?.cursor) {
            return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
          }
          
          const end = 2 + Number(req.query.limit);
          return cursorResponse(defaultObjects.slice(2, end), 'page2', 'page3');
        })
        .times(2);

      const { data } = await execute(list('case', { limit: 3, pageSize: 2 }))(state);

      expect(limits).to.eql([2, 1]);
      expect(data.map(c => c.case_id)).to.eql(['1', '2', '3']);
    });

    it('should not request another page when the limit is met exactly', async () => {
      let callCount = 0;

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          callCount++;
          if (!req.query?.cursor) return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
          return cursorResponse(defaultObjects.slice(2, 4), 'page2', 'page3');
        })
        .times(2);

      const { data } = await execute(list('case', { limit: 4, pageSize: 2 }))(state);

      expect(callCount).to.equal(2);
      expect(data.length).to.equal(4);
    });

    it('should only request the limit when it is smaller than the pageSize', async () => {
      const limits = [];

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          limits.push(req.query?.limit);
          return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
        });

      const { data } = await execute(list('case', { limit: 2, pageSize: 5 }))(state);

      expect(limits).to.eql([2]);
      expect(data.length).to.equal(2);
    });

    it('should not return more than the limit if the server sends extra records', async () => {
      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, () => cursorResponse(defaultObjects, null, null));

      const { data } = await execute(list('case', { limit: 4, pageSize: 4 }))(state);

      expect(data.length).to.equal(4);
      expect(data.map(c => c.case_id)).to.eql(['1', '2', '3', '4']);
    });

    it('should only request what is left on offset-paginated responses', async () => {
      const limits = [];

      testServer
        .intercept({
          path: new RegExp(`/a/${domain}/api/case/v1`),
          method: 'GET',
        })
        .reply(200, req => {
          limits.push(req.query?.limit);
          return paginatedResponse(req.query?.offset, req.query?.limit);
        })
        .times(3);

      const { data } = await execute(
        list('case', { apiVersion: 'v1', limit: 5, pageSize: 2 })
      )(state);

      expect(limits).to.eql([2, 2, 1]);
      expect(data.length).to.equal(5);
    });

    it('should return exactly the limit when the server max page size is smaller than the pageSize (cursor)', async () => {
      const SERVER_MAX = 10;
      const items = Array.from({ length: 20 }, (_, i) => ({ case_id: `${i + 1}` }));
      const limits = [];

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          limits.push(req.query?.limit);
          const start = req.query?.cursor ? Number(req.query.cursor) : 0;
          const size = Math.min(Number(req.query?.limit), SERVER_MAX);
          const end = start + size;
          return cursorResponse(
            items.slice(start, end),
            null,
            end < items.length ? `${end}` : null
          );
        })
        .times(2);

      const { data } = await execute(list('case', { limit: 11 }))(state);

      // default pageSize (1000) is capped to the limit, the server caps it again to 10
      expect(limits).to.eql([11, 1]);
      expect(data.length).to.equal(11);
      expect(data.map(c => c.case_id)).to.eql(
        items.slice(0, 11).map(c => c.case_id)
      );
    });

    it('should return exactly the limit when the server max page size is smaller than the pageSize (offset)', async () => {
      const SERVER_MAX = 10;
      const items = Array.from({ length: 20 }, (_, i) => ({ case_id: `${i + 1}` }));
      const offsets = [];

      testServer
        .intercept({
          path: new RegExp(`/a/${domain}/api/case/v1`),
          method: 'GET',
        })
        .reply(200, req => {
          const offset = Number(req.query?.offset ?? 0);
          const size = Math.min(Number(req.query?.limit), SERVER_MAX);
          offsets.push(offset);
          return paginatedResponse(offset, size, items);
        })
        .times(2);

      const { data } = await execute(
        list('case', { apiVersion: 'v1', limit: 11, pageSize: 1000 })
      )(state);

      // the offset must advance by what the server actually returned (10), not by pageSize
      expect(offsets).to.eql([0, 10]);
      expect(data.length).to.equal(11);
      expect(data.map(c => c.case_id)).to.eql(
        items.slice(0, 11).map(c => c.case_id)
      );
    });

    it('should send other options as query params on every page', async () => {
      const queries = [];

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          queries.push(req.query);
          if (!req.query?.cursor) return cursorResponse(defaultObjects.slice(0, 2), null, 'page2');
          return cursorResponse(defaultObjects.slice(2, 4), 'page2', null);
        })
        .times(2);

      await execute(
        list('case', { pageSize: 2, case_type: 'household' })
      )(state);

      expect(queries.map(q => q.case_type)).to.eql(['household', 'household']);
      expect(queries.map(q => q.limit)).to.eql([2, 2]);
    });

    it('should not send OpenFn options as query params', async () => {
      let query;

      testServer
        .intercept({ path: casePath, method: 'GET' })
        .reply(200, req => {
          query = req.query;
          return cursorResponse(defaultObjects.slice(0, 2), null, null);
        });

      await execute(
        list('case', {
          resultsKey: 'cases',
          apiVersion: 'v2',
          pageSize: 2,
          headers: { 'x-test': 'yes' },
          case_type: 'household',
        })
      )(state);

      expect(query.case_type).to.equal('household');
      for (const key of ['resultsKey', 'apiVersion', 'pageSize', 'headers']) {
        expect(query, key).to.not.have.property(key);
      }
    });

    it('should reject an invalid limit or pageSize', async () => {
      for (const options of [
        { limit: 0 },
        { limit: -1 },
        { pageSize: 0 },
        { pageSize: 'abc' },
      ]) {
        const error = await execute(list('case', options))(state).catch(e => e);

        expect(error.message, JSON.stringify(options)).to.match(
          /Invalid (limit|pageSize)/
        );
      }
    });
  });
});

describe('getResource', () => {
  it('should fetch a single resource by string ID', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/case/v2/abc123`,
        method: 'GET',
      })
      .reply(200, () => ({ case_id: 'abc123', properties: { case_type: 'household' } }));

    const state = { configuration };
    const { data } = await execute(getResource('case', 'abc123'))(state);

    expect(data.case_id).to.equal('abc123');
    expect(Array.isArray(data)).to.be.false;
  });

  it('should fetch multiple resources by array of IDs', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/case/v2/abc,def`,
        method: 'GET',
      })
      .reply(200, () => ({ cases: [{ case_id: 'abc' }, { case_id: 'def' }] }));

    const state = { configuration };
    const { data } = await execute(getResource('case', ['abc', 'def']))(state);

    expect(Array.isArray(data.cases)).to.be.true;
    expect(data.cases.length).to.equal(2);
  });

  it('should filter out falsy IDs', async () => {
    testServer
      .intercept({
        path: `/a/${domain}/api/case/v2/abc`,
        method: 'GET',
      })
      .reply(200, () => ({ cases: [{ case_id: 'abc' }] }));

    const state = { configuration };
    const { data } = await execute(getResource('case', ['abc', null, '', undefined]))(state);

    expect(data.cases.length).to.equal(1);
  });
});

describe('fetchReportData', () => {
  it('sends the params with the report request, not with the post', async () => {
    const report = { objects: [{ id: 1 }] };
    testServer
      .intercept({
        path: `/a/${domain}/api/v0.5/configurablereportdata/abcde/`,
        method: 'GET',
        query: { limit: 10 },
      })
      .reply(200, report, { headers: { 'content-type': 'application/json' } });
    testServer
      .intercept({
        path: '/post-target/',
        method: 'POST',
        body: JSON.stringify(report),
      })
      .reply(200, {}, { headers: { 'content-type': 'application/json' } });

    const state = { configuration };
    const result = await fetchReportData(
      'abcde',
      { limit: 10 },
      '/post-target/'
    )(state);

    expect(result).to.equal(state);
  });
});
