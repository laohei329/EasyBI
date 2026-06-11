import { describe, expect, it } from 'vitest';
import axios from 'axios';
import { axiosBizErrorCode, isAxiosConflictError } from './request';

describe('axiosBizErrorCode', () => {
  it('reads R.code from response body', () => {
    const error = new axios.AxiosError(
      'conflict',
      '409',
      undefined,
      undefined,
      {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
        data: { code: 409, message: 'Dashboard version conflict' },
      },
    );
    expect(axiosBizErrorCode(error)).toBe(409);
    expect(isAxiosConflictError(error)).toBe(true);
  });

  it('falls back to HTTP status when body has no code', () => {
    const error = new axios.AxiosError(
      'conflict',
      '409',
      undefined,
      undefined,
      {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
        data: { message: 'Dashboard version conflict' },
      },
    );
    expect(axiosBizErrorCode(error)).toBe(409);
    expect(isAxiosConflictError(error)).toBe(true);
  });

  it('returns false for non-409 errors', () => {
    expect(isAxiosConflictError(new Error('fail'))).toBe(false);
  });
});
