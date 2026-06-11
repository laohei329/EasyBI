import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('ensureChinaMapRegistered', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('retries after fetch failure', async () => {
    const { ensureChinaMapRegistered: loadMap } = await import('./mapGeo');
    const registerMap = vi.fn();
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ type: 'FeatureCollection', features: [] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await expect(loadMap(registerMap)).rejects.toThrow('network');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await loadMap(registerMap);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(registerMap).toHaveBeenCalledWith('china', expect.any(Object));
  });
});
