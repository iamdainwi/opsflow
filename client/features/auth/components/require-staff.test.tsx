import { mocks } from '@/tests/module-mocks';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { admin, employee, manager } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { RequireStaff } from './require-staff';

describe('RequireStaff', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([manager, admin])('shows the page to a $role', async (user) => {
    mocks.usersApi.me.mockResolvedValue(user);
    renderWithQuery(
      <RequireStaff>
        <p>secret page</p>
      </RequireStaff>,
    );
    expect(await screen.findByText('secret page')).toBeInTheDocument();
  });

  it('blocks employees with an explanation', async () => {
    mocks.usersApi.me.mockResolvedValue(employee);
    renderWithQuery(
      <RequireStaff>
        <p>secret page</p>
      </RequireStaff>,
    );
    expect(await screen.findByText('No access')).toBeInTheDocument();
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });

  it('renders nothing sensitive while the user is loading', () => {
    mocks.usersApi.me.mockReturnValue(new Promise(() => {}));
    renderWithQuery(
      <RequireStaff>
        <p>secret page</p>
      </RequireStaff>,
    );
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });
});
