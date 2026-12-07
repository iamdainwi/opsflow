import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api';
import { employee } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { RegisterForm } from './register-form';

const fill = async (password = 'supersecret1') => {
  await userEvent.type(screen.getByLabelText('Full name'), 'Eve Employee');
  await userEvent.type(screen.getByLabelText('Email'), 'eve@x.test');
  await userEvent.type(screen.getByLabelText('Password'), password);
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
};

describe('RegisterForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates every field', async () => {
    renderWithQuery(<RegisterForm />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Create account' }),
    );

    expect(await screen.findByText('Enter your name')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument();
    expect(mocks.authApi.register).not.toHaveBeenCalled();
  });

  it('registers, signs in, and lands on the tickets list', async () => {
    mocks.authApi.register.mockResolvedValue(employee);
    mocks.authApi.login.mockResolvedValue({ user: employee });
    renderWithQuery(<RegisterForm />);
    await fill();

    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith('/tickets'),
    );
    expect(mocks.authApi.register).toHaveBeenCalledWith({
      name: 'Eve Employee',
      email: 'eve@x.test',
      password: 'supersecret1',
    });
    expect(mocks.authApi.login).toHaveBeenCalledWith({
      email: 'eve@x.test',
      password: 'supersecret1',
    });
  });

  it('shows a duplicate-email error without signing in', async () => {
    mocks.authApi.register.mockRejectedValue(
      new ApiError('Email already registered', 409),
    );
    renderWithQuery(<RegisterForm />);
    await fill();

    expect(
      await screen.findByText('Email already registered'),
    ).toBeInTheDocument();
    expect(mocks.authApi.login).not.toHaveBeenCalled();
  });
});
