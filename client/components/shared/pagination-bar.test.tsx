import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PaginationBar } from './pagination-bar';

describe('PaginationBar', () => {
  it('shows the visible range and page count', () => {
    render(
      <PaginationBar page={2} limit={20} total={45} onPageChange={() => {}} />,
    );
    expect(screen.getByText('21–40 of 45')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 3')).toBeInTheDocument();
  });

  it('disables previous on the first page and next on the last', () => {
    const { rerender } = render(
      <PaginationBar page={1} limit={20} total={45} onPageChange={() => {}} />,
    );
    expect(screen.getByLabelText('Previous page')).toBeDisabled();
    expect(screen.getByLabelText('Next page')).toBeEnabled();

    rerender(
      <PaginationBar page={3} limit={20} total={45} onPageChange={() => {}} />,
    );
    expect(screen.getByLabelText('Next page')).toBeDisabled();
    expect(screen.getByText('41–45 of 45')).toBeInTheDocument();
  });

  it('reports page changes', async () => {
    const onPageChange = vi.fn();
    render(
      <PaginationBar
        page={2}
        limit={20}
        total={45}
        onPageChange={onPageChange}
      />,
    );
    await userEvent.click(screen.getByLabelText('Next page'));
    await userEvent.click(screen.getByLabelText('Previous page'));
    expect(onPageChange.mock.calls).toEqual([[3], [1]]);
  });

  it('handles an empty result', () => {
    render(
      <PaginationBar page={1} limit={20} total={0} onPageChange={() => {}} />,
    );
    expect(screen.getByText('0–0 of 0')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
  });
});
