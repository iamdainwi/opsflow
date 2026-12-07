import { mocks } from '@/tests/module-mocks';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { admin, employee, manager } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { UsersTable } from './users-table';

describe('UsersTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usersApi.list.mockResolvedValue([employee, manager, admin]);
  });

  it('lets an admin change other people’s roles but not their own', async () => {
    mocks.usersApi.me.mockResolvedValue(admin);
    renderWithQuery(<UsersTable />);

    expect(await screen.findByText('Eve Employee')).toBeInTheDocument();
    expect(await screen.findAllByRole('combobox')).toHaveLength(2);
    expect(screen.getByText('Admin (you)')).toBeInTheDocument();
  });

  it('is read-only for managers', async () => {
    mocks.usersApi.me.mockResolvedValue(manager);
    renderWithQuery(<UsersTable />);

    expect(await screen.findByText('Eve Employee')).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByText('Manager (you)')).toBeInTheDocument();
  });

  it('reports a failure to load', async () => {
    mocks.usersApi.me.mockResolvedValue(admin);
    mocks.usersApi.list.mockRejectedValue(new Error('nope'));
    renderWithQuery(<UsersTable />);
    expect(await screen.findByText('Could not load this')).toBeInTheDocument();
  });
});
