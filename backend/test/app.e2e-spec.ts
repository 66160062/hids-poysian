import { call } from './support/api';

describe('AppController (e2e)', () => {
  it('/ (GET)', () => {
    return call('get', '/').expect(200).expect('Hello World!');
  });
});
