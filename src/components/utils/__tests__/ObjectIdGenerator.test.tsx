import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ObjectIdGenerator } from '../ObjectIdGenerator';

vi.mock('../../CopyWithToast.tsx', () => ({
  default: ({ text }: { text: string }) => <button type="button" data-testid="copy-btn">{text}</button>,
}));

describe('ObjectIdGenerator Component', () => {
  it('renders heading and generates one valid ObjectId on mount', () => {
    render(<ObjectIdGenerator />);
    expect(screen.getByText('MongoDB ObjectId Generator')).toBeInTheDocument();
    expect(screen.getByText('1 ObjectId')).toBeInTheDocument();
    const copyBtns = screen.getAllByTestId('copy-btn');
    // Header Copy All + 1 row Copy
    expect(copyBtns.length).toBe(2);
    expect(copyBtns[1].textContent).toMatch(/^[0-9a-f]{24}$/);
  });

  it('switches output format between lowercase hex, uppercase, and shell notation', () => {
    render(<ObjectIdGenerator />);
    fireEvent.click(screen.getByRole('button', { name: 'UPPERCASE' }));
    expect(screen.getAllByTestId('copy-btn')[1].textContent).toMatch(/^[0-9A-F]{24}$/);

    fireEvent.click(screen.getByRole('button', { name: 'ObjectId("...")' }));
    expect(screen.getAllByTestId('copy-btn')[1].textContent).toMatch(/^ObjectId\("[0-9a-f]{24}"\)$/);
  });

  it('generates the requested quantity of ObjectIds', () => {
    render(<ObjectIdGenerator />);
    const slider = screen.getByLabelText('Quantity of ObjectIds to generate');
    fireEvent.change(slider, { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate MongoDB ObjectIds' }));

    expect(screen.getByText('5 ObjectIds')).toBeInTheDocument();
    // 1 Copy All + 5 per-row Copy buttons
    expect(screen.getAllByTestId('copy-btn')).toHaveLength(6);
  });

  it('supports custom timestamp generation and reports invalid timestamps', () => {
    render(<ObjectIdGenerator />);
    fireEvent.click(screen.getByLabelText('Use custom timestamp'));

    const tsInput = screen.getByLabelText('Custom timestamp (ISO-8601 date or Unix seconds)');
    fireEvent.change(tsInput, { target: { value: '2026-01-15T00:00:00Z' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate MongoDB ObjectIds' }));

    expect(screen.getByText('2026-01-15T00:00:00.000Z')).toBeInTheDocument();

    fireEvent.change(tsInput, { target: { value: 'not-a-timestamp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generate MongoDB ObjectIds' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid ObjectId timestamp/i);
  });

  it('inspects a valid ObjectId and reports invalid input', () => {
    render(<ObjectIdGenerator />);
    const input = screen.getByLabelText('MongoDB ObjectId to inspect');

    fireEvent.change(input, { target: { value: 'ObjectId("507f1f77bcf86cd799439011")' } });
    expect(screen.getByText('Valid ObjectId')).toBeInTheDocument();
    expect(screen.getByText('bcf86cd799')).toBeInTheDocument();
    expect(screen.getByText('439011 (4427793)')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'bad-id' } });
    expect(screen.getByText('Invalid ObjectId')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
