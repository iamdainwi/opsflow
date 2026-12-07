import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api';
import { employee } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { LoginForm } from './login-form';

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.search.current = '';
  });

  it('validates before calling the API', async () => {
    renderWithQuery(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Enter a valid email address'),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(mocks.authApi.login).not.toHaveBeenCalled();
  });

  it('signs in and goes to the tickets list', async () => {
    mocks.authApi.login.mockResolvedValue({ user: employee });
    renderWithQuery(<LoginForm />);

    await userEvent.type(screen.getByLabelText('Email'), 'eve@x.test');
    await userEvent.type(screen.getByLabelText('Password'), 'supersecret1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith('/tickets'),
    );
    expect(mocks.authApi.login).toHaveBeenCalledWith({
      email: 'eve@x.test',
      password: 'supersecret1',
    });
  });

  it('returns to the page the user was sent from', async () => {
    mocks.search.current = 'next=%2Ftickets%2Fabc';
    mocks.authApi.login.mockResolvedValue({ user: employee });
    renderWithQuery(<LoginForm />);

    await userEvent.type(screen.getByLabelText('Email'), 'eve@x.test');
    await userEvent.type(screen.getByLabelText('Password'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith('/tickets/abc'),
    );
  });

  it('ignores an external redirect target', async () => {
    mocks.search.current = 'next=https%3A%2F%2Fevil.test';
    mocks.authApi.login.mockResolvedValue({ user: employee });
    renderWithQuery(<LoginForm />);

    await userEvent.type(screen.getByLabelText('Email'), 'eve@x.test');
    await userEvent.type(screen.getByLabelText('Password'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() =>
      expect(mocks.router.replace).toHaveBeenCalledWith('/tickets'),
    );
  });

  it('shows the server error and stays on the page', async () => {
    mocks.authApi.login.mockRejectedValue(
      new ApiError('Invalid credentials', 401),
    );
    renderWithQuery(<LoginForm />);

    await userEvent.type(screen.getByLabelText('Email'), 'eve@x.test');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid credentials')).toBeInTheDocument();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });
});
