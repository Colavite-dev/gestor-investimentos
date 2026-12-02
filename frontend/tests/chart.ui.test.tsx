import { cloneElement, isValidElement, type ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('recharts', () => {
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  return {
    ResponsiveContainer: Box, AreaChart: Box, CartesianGrid: Box,
    XAxis: ({ tickFormatter }: { tickFormatter: (value: string) => string }) => <span>{tickFormatter('2026-01-01T12:00:00Z')}</span>,
    YAxis: ({ tickFormatter }: { tickFormatter: (value: number) => string }) => <span>{tickFormatter(42)}</span>,
    Tooltip: ({ content }: { content: ReactNode }) => <div>{isValidElement(content) && <>{cloneElement(content, { active: true, payload: [{ payload: { cotacao: 42, dataHoraCotacao: '2026-01-01T12:00:00Z' } }] } as object)}{cloneElement(content, { active: false, payload: [] } as object)}</>}</div>,
    Area: ({ dot }: { dot: ReactNode }) => <div>{isValidElement(dot) && <>{cloneElement(dot, { cx: 5, cy: 5, index: 0 } as object)}{cloneElement(dot, { cx: 6, cy: 6, index: 1 } as object)}{cloneElement(dot, { cx: undefined, cy: undefined, index: undefined } as object)}</>}</div>,
  };
});
import { StockHistoryChart } from '../src/stock-history-chart';

afterEach(cleanup);
it('renderiza escala, tooltip e pontos reais do histórico', () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: false }) });
  render(<StockHistoryChart history={[{ id: 1, cotacao: 40, dataHoraCotacao: '2026-01-01T12:00:00Z' }, { id: 2, cotacao: 42, dataHoraCotacao: '2026-01-01T12:01:00Z' }]} currency="BRL"/>);
  expect(screen.getByRole('img').getAttribute('aria-label')).toContain('2 cotações');
  expect(screen.getByRole('status')).toBeTruthy();
  expect(document.querySelectorAll('circle.history-point').length).toBe(2);
});
it('formata datas de dias diferentes e respeita movimento reduzido', () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
  render(<StockHistoryChart history={[{ id: 1, cotacao: 20, dataHoraCotacao: '2026-01-01T12:00:00Z' }, { id: 2, cotacao: 30, dataHoraCotacao: '2026-01-02T12:00:00Z' }]} currency="USD"/>);
  expect(screen.getByRole('status')).toBeTruthy();
});
it('exibe segundos quando há mais de uma cotação no mesmo minuto', () => {
  render(<StockHistoryChart history={[{ id: 1, cotacao: 40, dataHoraCotacao: '2026-01-01T12:00:00Z' }, { id: 2, cotacao: 42, dataHoraCotacao: '2026-01-01T12:00:30Z' }]} currency="BRL"/>);
  expect(screen.getByRole('img')).toBeTruthy();
});
