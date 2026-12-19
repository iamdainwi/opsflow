import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { admin, employee, makeTicket, manager } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { TicketList } from './ticket-list';

const page = (tickets = [makeTicket()], total = tickets.length) => ({
  data: tickets,
  meta: { page: 1, limit: 20, total },
});

describe('TicketList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.search.current = '';
    mocks.usersApi.list.mockResolvedValue([employee, manager, admin]);
  });

  it('shows an employee their own tickets without staff-only controls', async () => {
    mocks.usersApi.me.mockResolvedValue(employee);
    mocks.ticketsApi.list.mockResolvedValue(
      page([makeTicket({ title: 'VPN access' })]),
    );
    renderWithQuery(<TicketList />);

    expect(
      await screen.findByRole('link', { name: 'VPN access' }),
    ).toHaveAttribute('href', '/tickets/t-1');
    expect(screen.getByText('Requests you have raised.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Assigned to me' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('columnheader', { name: 'Requester' }),
    ).not.toBeInTheDocument();
  });

  it('shows staff the requester column with resolved names', async () => {
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    expect(
      await screen.findByRole('columnheader', { name: 'Requester' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Eve Employee')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Assigned to me' }),
    ).toBeInTheDocument();
  });

  it('applies filters from the URL to the API request', async () => {
    mocks.search.current = 'status=IN_REVIEW&priority=HIGH&page=2&bogus=1';
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    await waitFor(() =>
      expect(mocks.ticketsApi.list).toHaveBeenCalledWith({
        page: 2,
        limit: 20,
        status: 'IN_REVIEW',
        priority: 'HIGH',
        category: undefined,
        assigneeId: undefined,
      }),
    );
  });

  it('ignores invalid filter values in the URL', async () => {
    mocks.search.current = 'status=NOPE&page=-3';
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    await waitFor(() =>
      expect(mocks.ticketsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, status: undefined }),
      ),
    );
  });

  it('filters by "assigned to me" using the current user id', async () => {
    mocks.search.current = 'mine=1';
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    await waitFor(() =>
      expect(mocks.ticketsApi.list).toHaveBeenCalledWith(
        expect.objectContaining({ assigneeId: manager.id }),
      ),
    );
  });

  it('writes filter changes to the URL and resets the page', async () => {
    mocks.search.current = 'page=3';
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Assigned to me' }),
    );
    expect(mocks.router.replace).toHaveBeenCalledWith('/tickets?mine=1');
  });

  it('offers to clear active filters', async () => {
    mocks.search.current = 'status=OPEN';
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(page());
    renderWithQuery(<TicketList />);

    await userEvent.click(
      await screen.findByRole('button', { name: /clear/i }),
    );
    expect(mocks.router.replace).toHaveBeenCalledWith('/tickets');
  });

  it('shows an empty state', async () => {
    mocks.usersApi.me.mockResolvedValue(employee);
    mocks.ticketsApi.list.mockResolvedValue(page([], 0));
    renderWithQuery(<TicketList />);
    expect(await screen.findByText('No tickets found')).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    mocks.usersApi.me.mockResolvedValue(employee);
    mocks.ticketsApi.list.mockRejectedValue(new Error('server exploded'));
    renderWithQuery(<TicketList />);

    expect(await screen.findByText('Could not load this')).toBeInTheDocument();
    mocks.ticketsApi.list.mockResolvedValue(page());
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('link', { name: 'VPN access' }),
    ).toBeInTheDocument();
  });

  it('labels assigned and unassigned tickets', async () => {
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.ticketsApi.list.mockResolvedValue(
      page([
        makeTicket({ id: 'a', title: 'A', assigneeId: admin.id }),
        makeTicket({ id: 'b', title: 'B', assigneeId: null }),
      ]),
    );
    renderWithQuery(<TicketList />);

    expect(await screen.findByText('Ada Admin')).toBeInTheDocument();
    expect(
      screen.getByRole('cell', { name: 'Unassigned' }),
    ).toBeInTheDocument();
  });
});
