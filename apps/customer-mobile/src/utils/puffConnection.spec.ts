import { ApiError } from '@soliton/api-client';
import { puffConnectionEvent } from './puffConnection';

describe('puffConnectionEvent', () => {
  it('says nothing before the first result', () => {
    expect(puffConnectionEvent({ error: null, dataUpdatedAt: 0, errorUpdatedAt: 0 })).toBeNull();
  });

  it('reports offline for a network failure', () => {
    const error = new ApiError(0, 'NETWORK', 'offline');
    expect(puffConnectionEvent({ error, dataUpdatedAt: 1, errorUpdatedAt: 2 })).toEqual({
      type: 'CONNECTION_LOST',
    });
  });

  it('reports a request failure for server errors', () => {
    const error = new ApiError(500, 'INTERNAL', 'boom');
    expect(puffConnectionEvent({ error, dataUpdatedAt: 0, errorUpdatedAt: 2 })).toEqual({
      type: 'REQUEST_FAILED',
    });
  });

  it('reports recovery once a newer success arrives', () => {
    const error = new ApiError(0, 'NETWORK', 'offline');
    expect(puffConnectionEvent({ error, dataUpdatedAt: 3, errorUpdatedAt: 2 })).toEqual({
      type: 'CONNECTION_RESTORED',
    });
    expect(puffConnectionEvent({ error: null, dataUpdatedAt: 3, errorUpdatedAt: 0 })).toEqual({
      type: 'CONNECTION_RESTORED',
    });
  });
});
