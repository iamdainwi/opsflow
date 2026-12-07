import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api';
import { makeTicket } from '@/tests/fixtures';
import { renderWithQuery } from '@/tests/render';
import { TicketForm } from './ticket-form';

describe('TicketForm', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requires title, description and category', async () => {
    renderWithQuery(<TicketForm />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Submit request' }),
    );

    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(screen.getByText('Describe what you need')).toBeInTheDocument();
    expect(mocks.ticketsApi.create).not.toHaveBeenCalled();
  });

  it('creates the ticket and opens it', async () => {
    mocks.ticketsApi.create.mockResolvedValue(makeTicket({ id: 'new-1' }));
    renderWithQuery(<TicketForm />);

    await userEvent.type(screen.getByLabelText('Title'), '  Laptop  ');
    await userEvent.type(
      screen.getByLabelText('Description'),
      'Need a new one',
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    await userEvent.click(
      await screen.findByRole('option', { name: 'Procurement' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Submit request' }),
    );

    await waitFor(() =>
      expect(mocks.router.push).toHaveBeenCalledWith('/tickets/new-1'),
    );
    expect(mocks.ticketsApi.create).toHaveBeenCalledWith({
      title: 'Laptop',
      description: 'Need a new one',
      category: 'PROCUREMENT',
      priority: 'MEDIUM',
    });
  });

  it('shows API errors', async () => {
    mocks.ticketsApi.create.mockRejectedValue(
      new ApiError('Too many requests. Please wait a moment and retry.', 429),
    );
    renderWithQuery(<TicketForm />);

    await userEvent.type(screen.getByLabelText('Title'), 'x');
    await userEvent.type(screen.getByLabelText('Description'), 'y');
    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }));
    await userEvent.click(
      await screen.findByRole('option', { name: 'IT access' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Submit request' }),
    );

    expect(await screen.findByText(/too many requests/i)).toBeInTheDocument();
    expect(mocks.router.push).not.toHaveBeenCalled();
  });
});
