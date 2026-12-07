import { ArgumentsHost, BadRequestException } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

const run = (exception: unknown) => {
  const json = vi.fn();
  const response = { status: vi.fn((_code: number) => ({ json })) };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => ({ method: 'GET', url: '/x' }),
    }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return {
    status: response.status.mock.calls[0][0],
    body: json.mock.calls[0][0],
  };
};

describe('AllExceptionsFilter', () => {
  it('keeps HTTP exception status and message', () => {
    const { status, body } = run(new BadRequestException(['a', 'b']));
    expect(status).toBe(400);
    expect(body).toMatchObject({
      statusCode: 400,
      path: '/x',
      message: ['a', 'b'],
    });
    expect(body.timestamp).toEqual(expect.any(String));
  });

  it('hides details of unexpected errors', () => {
    const { status, body } = run(new Error('db password is hunter2'));
    expect(status).toBe(500);
    expect(body.message).toBe('Internal server error');
    expect(JSON.stringify(body)).not.toContain('hunter2');
  });
});
