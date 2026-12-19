import type { components } from '../generated';

export type LoginPayload = components['schemas']['LoginUserDto'];
export type RegisterPayload = components['schemas']['RegisterUserDto'];
export type LoginResult = Pick<components['schemas']['LoginResponseDto'], 'user'>;
