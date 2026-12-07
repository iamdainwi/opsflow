import { mocks } from '@/tests/module-mocks';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithQuery } from '@/tests/render';
import { StatsView } from './stats-view';

const stats = (avg: number | null) => ({
  total: 10,
  byStatus: { OPEN: 4, IN_REVIEW: 1, APPROVED: 2, REJECTED: 1, CLOSED: 2 },
  byPriority: { LOW: 1, MEDIUM: 6, HIGH: 2, CRITICAL: 1 },
  avgResolutionSeconds: avg,
  generatedAt: '2026-12-01T10:00:00.000Z',
});

describe('StatsView', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows totals, breakdowns and a readable average', async () => {
    mocks.ticketsApi.stats.mockResolvedValue(stats(7_500));
    renderWithQuery(<StatsView />);

    expect(await screen.findByText('Total tickets')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('2h 5m')).toBeInTheDocument();
    expect(screen.getByText('By status')).toBeInTheDocument();
    expect(screen.getByText('By priority')).toBeInTheDocument();
    expect(screen.getByText('In review')).toBeInTheDocument();
  });

  it('shows a dash when nothing has been decided yet', async () => {
    mocks.ticketsApi.stats.mockResolvedValue(stats(null));
    renderWithQuery(<StatsView />);
    expect(await screen.findByText('—')).toBeInTheDocument();
  });

  it('reports a failure', async () => {
    mocks.ticketsApi.stats.mockRejectedValue(new Error('x'));
    renderWithQuery(<StatsView />);
    expect(await screen.findByText('Could not load this')).toBeInTheDocument();
  });
});
