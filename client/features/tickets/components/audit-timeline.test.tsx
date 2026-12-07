import { mocks } from '@/tests/module-mocks';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuditEntry } from '@/api';
import { admin, employee, manager } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { AuditTimeline } from './audit-timeline';

const entry = (overrides: Partial<AuditEntry>): AuditEntry => ({
  id: crypto.randomUUID(),
  action: 'TICKET_CREATED',
  actorId: employee.id,
  actorName: 'Eve Employee',
  previousState: null,
  newState: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
});

describe('AuditTimeline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.usersApi.me.mockResolvedValue(manager);
    mocks.usersApi.list.mockResolvedValue([employee, manager, admin]);
  });

  it('describes each kind of event in order', async () => {
    mocks.ticketsApi.audit.mockResolvedValue([
      entry({ action: 'TICKET_CREATED' }),
      entry({
        action: 'TICKET_ASSIGNED',
        actorId: manager.id,
        actorName: 'Max Manager',
        previousState: { assigneeId: null },
        newState: { assigneeId: manager.id },
      }),
      entry({
        action: 'TICKET_STATUS_CHANGED',
        actorId: manager.id,
        actorName: 'Max Manager',
        previousState: { status: 'OPEN' },
        newState: { status: 'IN_REVIEW' },
      }),
      entry({
        action: 'TICKET_RESUBMITTED',
        previousState: { status: 'REJECTED', title: 'Old' },
        newState: { status: 'OPEN', title: 'New', priority: 'HIGH' },
      }),
    ]);

    renderWithQuery(<AuditTimeline ticketId="t-1" />);

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('Eve Employee created the ticket');
    expect(items[1]).toHaveTextContent(
      'Max Manager assigned the ticket to Max Manager',
    );
    expect(items[2]).toHaveTextContent(
      'changed the status from Open to In review',
    );
    expect(items[3]).toHaveTextContent(
      'resubmitted the ticket (updated title, priority)',
    );
  });

  it('says reassigned when there was a previous assignee', async () => {
    mocks.ticketsApi.audit.mockResolvedValue([
      entry({
        action: 'TICKET_ASSIGNED',
        previousState: { assigneeId: manager.id },
        newState: { assigneeId: admin.id },
      }),
    ]);
    renderWithQuery(<AuditTimeline ticketId="t-1" />);
    expect(
      await screen.findByText(/reassigned the ticket to Ada Admin/),
    ).toBeInTheDocument();
  });

  it('shows an error with a retry when loading fails', async () => {
    mocks.ticketsApi.audit.mockRejectedValue(new Error('boom'));
    renderWithQuery(<AuditTimeline ticketId="t-1" />);
    expect(await screen.findByText('Could not load this')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
  });
});
