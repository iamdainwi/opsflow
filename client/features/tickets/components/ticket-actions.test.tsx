import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/api';
import { admin, employee, makeTicket, manager } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { TicketActions } from './ticket-actions';

const buttonNames = () =>
  screen.queryAllByRole('button').map((b) => b.textContent?.trim());

const renderActions = (user: User, ticket = makeTicket()) => {
  mocks.usersApi.me.mockResolvedValue(user);
  mocks.usersApi.list.mockResolvedValue([employee, manager, admin]);
  return renderWithQuery(<TicketActions ticket={ticket} user={user} />);
};

describe('TicketActions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('gives an employee nothing to do on an open ticket', () => {
    const { container } = renderActions(employee);
    expect(container).toBeEmptyDOMElement();
  });

  it('lets the creator edit and resubmit a rejected ticket', () => {
    renderActions(employee, makeTicket({ status: 'REJECTED' }));
    expect(buttonNames()).toEqual(['Edit & resubmit']);
  });

  it('shows staff the review actions for an open ticket', () => {
    renderActions(manager);
    expect(buttonNames()).toEqual([
      'Assign',
      'Start review',
      'Approve',
      'Reject',
    ]);
  });

  it('offers only closing once decided', () => {
    renderActions(manager, makeTicket({ status: 'APPROVED' }));
    expect(buttonNames()).toEqual(['Close ticket']);
  });

  it('offers nothing on a closed ticket', () => {
    const { container } = renderActions(
      manager,
      makeTicket({ status: 'CLOSED' }),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('hides approve and reject on the viewer’s own ticket', () => {
    renderActions(manager, makeTicket({ createdBy: manager.id }));
    expect(buttonNames()).toEqual(['Assign', 'Start review']);
  });

  it('calls the API with the chosen transition', async () => {
    mocks.ticketsApi.changeStatus.mockResolvedValue(
      makeTicket({ status: 'APPROVED' }),
    );
    renderActions(manager);

    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(mocks.ticketsApi.changeStatus).toHaveBeenCalledWith(
        't-1',
        'APPROVED',
      ),
    );
  });
});
