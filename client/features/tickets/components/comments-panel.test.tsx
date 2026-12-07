import { mocks } from '@/tests/module-mocks';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQuery } from '@/tests/render';
import { CommentsPanel } from './comments-panel';

describe('CommentsPanel', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists comments with their authors', async () => {
    mocks.ticketsApi.comments.mockResolvedValue([
      {
        id: 'c1',
        authorId: 'u1',
        authorName: 'Eve Employee',
        body: 'Flight is Monday',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
    ]);
    renderWithQuery(<CommentsPanel ticketId="t-1" />);

    expect(await screen.findByText('Flight is Monday')).toBeInTheDocument();
    expect(screen.getByText('Eve Employee')).toBeInTheDocument();
  });

  it('shows an empty message', async () => {
    mocks.ticketsApi.comments.mockResolvedValue([]);
    renderWithQuery(<CommentsPanel ticketId="t-1" />);
    expect(await screen.findByText('No comments yet.')).toBeInTheDocument();
  });

  it('only enables Comment when there is text, then posts and clears', async () => {
    mocks.ticketsApi.comments.mockResolvedValue([]);
    mocks.ticketsApi.addComment.mockResolvedValue({});
    renderWithQuery(<CommentsPanel ticketId="t-1" />);

    const button = await screen.findByRole('button', { name: 'Comment' });
    expect(button).toBeDisabled();

    const box = screen.getByLabelText('Comment', { selector: 'textarea' });
    await userEvent.type(box, '  hello team  ');
    expect(button).toBeEnabled();
    await userEvent.click(button);

    await waitFor(() =>
      expect(mocks.ticketsApi.addComment).toHaveBeenCalledWith(
        't-1',
        'hello team',
      ),
    );
    await waitFor(() => expect(box).toHaveValue(''));
  });

  it('ignores whitespace-only comments', async () => {
    mocks.ticketsApi.comments.mockResolvedValue([]);
    renderWithQuery(<CommentsPanel ticketId="t-1" />);
    await userEvent.type(
      await screen.findByLabelText('Comment', { selector: 'textarea' }),
      '   ',
    );
    expect(screen.getByRole('button', { name: 'Comment' })).toBeDisabled();
  });
});
