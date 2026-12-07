import { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from './client';
import { ApiError } from './errors';
import * as redirect from './redirect';

vi.mock('./redirect', () => ({
  redirectToLogin: vi.fn(),
  isOnPublicPage: vi.fn(() => false),
}));

const failWith = (status: number) => {
  http.defaults.adapter = async (config) => {
    throw new AxiosError('fail', 'ERR', config, undefined, {
      status,
      data: { message: 'nope' },
      statusText: '',
      headers: {},
      config,
    } as never);
  };
};

describe('http client', () => {
  beforeEach(() => vi.clearAllMocks());

  it('targets the same-origin proxy', () => {
    expect(http.defaults.baseURL).toBe('/api');
  });

  it('turns failures into ApiError', async () => {
    failWith(403);
    await expect(http.get('/x')).rejects.toBeInstanceOf(ApiError);
    expect(redirect.redirectToLogin).not.toHaveBeenCalled();
  });

  it('sends the user to sign in on 401', async () => {
    failWith(401);
    await expect(http.get('/x')).rejects.toMatchObject({ status: 401 });
    expect(redirect.redirectToLogin).toHaveBeenCalledOnce();
  });

  it('does not redirect on 401 from the public pages (bad password)', async () => {
    vi.mocked(redirect.isOnPublicPage).mockReturnValueOnce(true);
    failWith(401);
    await expect(http.post('/auth/login')).rejects.toMatchObject({
      status: 401,
    });
    expect(redirect.redirectToLogin).not.toHaveBeenCalled();
  });
});
