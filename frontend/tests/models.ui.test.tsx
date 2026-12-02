import { expect, it } from 'vitest';
import { applyOperationQuote, beginOperationPricing, calculateOperationTotal, editOperationPrice, failOperationQuote } from '../src/operation-pricing';
import { calculatePriceDomain, formatHistoryAxisDate, formatHistoryTooltipDate, formatPriceAxis, hasSameMinuteCollision, sortHistoryChronologically } from '../src/stock-history-model';
import { categoricalChartColor, CATEGORICAL_CHART_COLORS } from '../src/chart-theme';
import { formatCurrency, formatDate, formatNumber, formatOptionalCurrency, formatPercent } from '../src/utils/format';

it('mantém preço editado, ignora resposta obsoleta e informa falha de cotação', () => {
  const initial = beginOperationPricing(7, 1, undefined, true);
  expect(initial.unitPrice).toBe('');
  expect(applyOperationQuote(initial, 8, 1, 40)).toBe(initial);
  expect(applyOperationQuote(initial, 7, 2, 40)).toBe(initial);
  expect(applyOperationQuote(initial, 7, 1, -1)).toBe(initial);
  const quoted = applyOperationQuote(initial, 7, 1, 40);
  expect(quoted.unitPrice).toBe('40');
  const edited = editOperationPrice(quoted, '45');
  expect(applyOperationQuote(edited, 7, 1, 41).unitPrice).toBe('45');
  expect(failOperationQuote(edited, 8, 1)).toBe(edited);
  expect(failOperationQuote(quoted, 7, 1).notice).toMatch(/última cotação/);
  expect(failOperationQuote(initial, 7, 1, 'Fonte indisponível').error).toMatch(/Fonte indisponível/);
  expect(failOperationQuote(initial, 7, 1).error).toMatch(/Não foi possível obter/);
  expect(beginOperationPricing(7, 2, 50, false).unitPrice).toBe('50');
  expect(calculateOperationTotal('2', '45')).toBe(90);
  expect(calculateOperationTotal('-2', '')).toBe(0);
});

const row = (id: number, cotacao: number, dataHoraCotacao: string) => ({ id, cotacao, dataHoraCotacao });
it('ordena histórico, formata datas e calcula escalas com preços reais', () => {
  const input = [row(2, 20, '2026-01-02T12:00:00Z'), row(1, 10, '2026-01-01T12:00:00Z')];
  expect(sortHistoryChronologically(input).map(item => item.id)).toEqual([1, 2]);
  expect(input[0].id).toBe(2);
  expect(calculatePriceDomain([])).toEqual([0, 1]);
  const [min, max] = calculatePriceDomain(input);
  expect(min).toBeLessThan(10); expect(max).toBeGreaterThan(20);
  expect(calculatePriceDomain([row(1, 0, '2026-01-01T12:00:00Z')])[0]).toBe(0);
  expect(hasSameMinuteCollision(input)).toBe(false);
  expect(hasSameMinuteCollision([row(1, 10, '2026-01-01T12:00:00Z'), row(2, 11, '2026-01-01T12:00:30Z')])).toBe(true);
  expect(formatHistoryAxisDate('2026-01-01T12:00:00Z', true)).toMatch(/:/);
  expect(formatHistoryAxisDate('2026-01-01T12:00:00Z', true, true)).toMatch(/:/);
  expect(formatHistoryAxisDate('2026-01-01T12:00:00Z', false)).toMatch(/01/);
  expect(formatHistoryTooltipDate('2026-01-01T12:00:00Z')).toMatch(/2026/);
  expect(formatPriceAxis(20, 'BRL')).toMatch(/R\$/);
  expect(formatPriceAxis(20000, 'USD')).toMatch(/US\$/);
  expect(formatPriceAxis(200, 'BRL')).toMatch(/R\$/);
});

it('formata valores opcionais e repete a paleta em qualquer índice', () => {
  expect(categoricalChartColor(0)).toBe(CATEGORICAL_CHART_COLORS[0]);
  expect(categoricalChartColor(8)).toBe(CATEGORICAL_CHART_COLORS[0]);
  expect(categoricalChartColor(-1)).toBe(CATEGORICAL_CHART_COLORS[1]);
  expect(formatCurrency(10)).toMatch(/R\$/);
  expect(formatCurrency(10, 'USD')).toMatch(/US\$/);
  expect(formatOptionalCurrency(null)).toBe('—');
  expect(formatOptionalCurrency(10)).toMatch(/R\$/);
  expect(formatNumber(undefined)).toBe('0');
  expect(formatPercent(undefined)).toBe('—');
  expect(formatPercent(10)).toMatch(/10,00%/);
  expect(formatDate(undefined)).toBe('—');
  expect(formatDate('2026-01-01T12:00:00Z')).toMatch(/2026/);
});
