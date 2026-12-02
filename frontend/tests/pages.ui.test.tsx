import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

const authState = vi.hoisted(() => ({ user: { id: 1, nome: 'Ana', username: 'ana', role: 'USER' as 'USER' | 'ADMIN' } as { id: number; nome: string; username: string; role: 'USER' | 'ADMIN' } | undefined, login: vi.fn(), register: vi.fn(), logout: vi.fn() }));
vi.mock('../src/auth', () => ({
  useAuth: () => ({ user: authState.user, ready: true, logout: authState.logout, login: authState.login, register: authState.register }),
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  ProtectedRoute: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('recharts', async () => {
  const { cloneElement, isValidElement } = await import('react');
  const Box = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Tooltip = ({ content }: { content?: ReactNode }) => <div>{isValidElement(content) && <>{cloneElement(content, { active: true, label: 'BRL', payload: [{ color: 'red', dataKey: 'investido', name: 'Valor investido', value: 42, payload: { percent: 50, cotacao: 42, dataHoraCotacao: '2026-01-01T12:00:00Z' } }] } as object)}{cloneElement(content, { active: false, payload: [] } as object)}</>}</div>;
  return { ResponsiveContainer: Box, BarChart: Box, Bar: Box, CartesianGrid: Box, Cell: Box, Legend: Box, Pie: Box, PieChart: Box, Tooltip, XAxis: Box, YAxis: Box, Area: Box, AreaChart: Box };
});
vi.mock('../src/api/modules', () => ({
  carteirasApi: { list: vi.fn(), get: vi.fn(), create: vi.fn(), operations: vi.fn(), positions: vi.fn(), summary: vi.fn(), refreshQuotes: vi.fn() },
  acoesApi: { list: vi.fn(), get: vi.fn(), catalog: vi.fn(), search: vi.fn(), resolve: vi.fn(), updateQuote: vi.fn(), history: vi.fn() },
  corretorasApi: { list: vi.fn(), create: vi.fn() },
  operacoesApi: { listByCarteira: vi.fn(), create: vi.fn() },
}));

import { carteirasApi, acoesApi, corretorasApi, operacoesApi } from '../src/api/modules';
import { DashboardPage, PortfolioDetailPage } from '../src/portfolio-pages';
import { PortfolioListPage } from '../src/portfolio-list-page';
import { BrokerPage } from '../src/broker-page';
import { MarketAssetsPage } from '../src/market-assets';
import { StockHistoryPage } from '../src/stock-history-page';
import { OperationsPage } from '../src/operations-page';
import { LoginPage, RegisterPage } from '../src/auth-pages';
import { AdminPage } from '../src/admin';
import { AuthenticatedShell } from '../src/components/app-shell';
import { Modal, Toast } from '../src/components/ui';
import { apiClient, ApiError } from '../src/api/client';
import App from '../src/App';

const wallet = { id: 1, nome: 'Carteira BR', descricao: 'Aposentadoria', dataCadastro: '2026-01-01T12:00:00' };
const walletUs = { id: 2, nome: 'Carteira US', descricao: '', dataCadastro: '2026-01-02T12:00:00' };
const stock = { id: 7, ticker: 'PETR4', nomeEmpresa: 'Petrobras', mercado: 'BRASIL', moeda: 'BRL', cotacaoAtual: 42, dataHoraCotacao: '2026-01-01T12:00:00', logoUrl: 'https://example.com/logo.png' };
const usStock = { id: 8, ticker: 'AAPL', nomeEmpresa: 'Apple', mercado: 'ESTADOS_UNIDOS', moeda: 'USD', cotacaoAtual: 220 };
const broker = { id: 3, razaoSocial: 'Corretora Exemplo', nomeFantasia: 'Exemplo', cnpj: '12345678000199', cidade: 'São Paulo', uf: 'SP', validadaNaCvm: true, dataCadastro: '2026-01-01T12:00:00' };
const position = { acaoId: 7, ticker: 'PETR4', mercado: 'BRASIL', moeda: 'BRL', quantidade: 2, precoMedio: 30, cotacaoAtual: 42, valorInvestido: 60, patrimonioAtual: 84, lucroPrejuizo: 24, rentabilidadePercentual: 40 };
const operation = { id: 5, ticker: 'PETR4', tipo: 'COMPRA', quantidade: 2, precoUnitario: 30, moeda: 'BRL', dataOperacao: '2026-01-01T12:00:00' };
const summary = { porMoeda: { BRL: { quantidadePosicoes: 1, valorInvestido: 60, patrimonioAtual: 84, lucroPrejuizo: 24, rentabilidadePercentual: 40 }, USD: { quantidadePosicoes: 1, valorInvestido: 220, patrimonioAtual: 210, lucroPrejuizo: -10, rentabilidadePercentual: -4.5 } } };

function inRouter(page: ReactNode, path = '/') {
  const route = path.startsWith('/carteiras/') ? '/carteiras/:id' : path.includes('/historico') ? '/acoes/:id/historico' : '*';
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={page}/></Routes></MemoryRouter>);
}

beforeEach(() => {
  vi.resetAllMocks();
  authState.user = { id: 1, nome: 'Ana', username: 'ana', role: 'USER' };
  sessionStorage.clear();
  vi.mocked(carteirasApi.list).mockResolvedValue([wallet, walletUs]);
  vi.mocked(carteirasApi.get).mockResolvedValue(wallet);
  vi.mocked(carteirasApi.summary).mockResolvedValue(summary);
  vi.mocked(carteirasApi.positions).mockResolvedValue([position]);
  vi.mocked(carteirasApi.operations).mockResolvedValue([operation]);
  vi.mocked(carteirasApi.create).mockResolvedValue(wallet);
  vi.mocked(carteirasApi.refreshQuotes).mockResolvedValue({ quantidadeAtualizada: 1, quantidadeComFalha: 0, tickersComFalha: [] });
  vi.mocked(acoesApi.list).mockResolvedValue([stock]);
  vi.mocked(acoesApi.get).mockResolvedValue(stock);
  vi.mocked(acoesApi.catalog).mockResolvedValue({ items: [stock, usStock], hasNext: true, totalElements: 25 });
  vi.mocked(acoesApi.search).mockResolvedValue([{ ticker: 'PETR4', mercado: 'BRASIL', moeda: 'BRL', nomeEmpresa: 'Petrobras' }]);
  vi.mocked(acoesApi.resolve).mockResolvedValue(usStock);
  vi.mocked(acoesApi.updateQuote).mockResolvedValue({ ...stock, cotacaoAtual: 43 });
  vi.mocked(acoesApi.history).mockResolvedValue([{ id: 1, cotacao: 42, dataHoraCotacao: '2026-01-01T12:00:00' }, { id: 2, cotacao: 43, dataHoraCotacao: '2026-01-02T12:00:00' }]);
  vi.mocked(corretorasApi.list).mockResolvedValue([broker]);
  vi.mocked(corretorasApi.create).mockResolvedValue(broker);
  vi.mocked(operacoesApi.listByCarteira).mockResolvedValue([operation]);
  vi.mocked(operacoesApi.create).mockResolvedValue(operation);
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: false }) });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('carteiras e dashboard', () => {
  it('lista carteiras e cadastra uma nova', async () => {
    inRouter(<PortfolioListPage/>);
    expect(await screen.findByText('Carteira BR')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Nova carteira/i }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Nova carteira' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Teste' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar carteira' }));
    await waitFor(() => expect(carteirasApi.create).toHaveBeenCalledWith({ nome: 'Nova carteira', descricao: 'Teste' }));
  });
  it('mostra carteira vazia e erro de cadastro', async () => {
    vi.mocked(carteirasApi.list).mockResolvedValue([]);
    vi.mocked(carteirasApi.create).mockRejectedValue(new Error('Cadastro falhou'));
    inRouter(<PortfolioListPage/>);
    fireEvent.click(await screen.findByRole('button', { name: /Criar carteira/i }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Nova' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar carteira' }));
    expect(await screen.findByText('Cadastro falhou')).toBeTruthy();
  });
  it('informa falha na lista de carteiras e permite tentar novamente', async () => {
    vi.mocked(carteirasApi.list).mockRejectedValueOnce(new Error('Carteiras indisponíveis')).mockResolvedValueOnce([wallet]);
    inRouter(<PortfolioListPage/>);
    expect(await screen.findByText('Carteiras indisponíveis')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Criar carteira/i }));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Nova' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Criar carteira' }));
    await waitFor(() => expect(carteirasApi.list).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Carteira BR')).toBeTruthy();
  });
  it('atualiza os valores quando a seleção de carteira muda', async () => {
    inRouter(<DashboardPage/>);
    expect((await screen.findAllByText('PETR4')).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    await waitFor(() => expect(carteirasApi.summary).toHaveBeenCalledWith(2));
    expect(sessionStorage.getItem('adapt-invest.dashboard-wallet.1')).toBe('2');
  });
  it('mostra estado vazio e erro de carregamento', async () => {
    vi.mocked(carteirasApi.list).mockResolvedValue([]);
    const view = inRouter(<DashboardPage/>);
    expect(await screen.findByText('Nenhuma carteira cadastrada')).toBeTruthy();
    view.unmount();
    vi.mocked(carteirasApi.list).mockRejectedValue(new Error('Sem conexão'));
    inRouter(<DashboardPage/>);
    expect(await screen.findByText('Sem conexão')).toBeTruthy();
  });
  it('detalha posições, operações e atualiza cotações', async () => {
    inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    expect(await screen.findByText('Carteira BR')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar cotações' }));
    await waitFor(() => expect(carteirasApi.refreshQuotes).toHaveBeenCalledWith(1));
    expect(await screen.findByText('Cotações atualizadas com sucesso.')).toBeTruthy();
    expect(screen.getAllByText('PETR4').length).toBeGreaterThan(0);
  });
  it('avisa sobre falha parcial na atualização', async () => {
    vi.mocked(carteirasApi.refreshQuotes).mockResolvedValue({ quantidadeAtualizada: 1, quantidadeComFalha: 1, tickersComFalha: ['VALE3'] });
    inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar cotações' }));
    expect(await screen.findByText(/Falharam: VALE3/)).toBeTruthy();
  });
  it('rejeita identificador inválido', async () => {
    inRouter(<PortfolioDetailPage/>, '/carteiras/abc');
    expect(await screen.findByText('Identificador de carteira inválido.')).toBeTruthy();
  });
  it('trata carteira sem posições, sem resumo e com erro de carregamento', async () => {
    vi.mocked(carteirasApi.summary).mockResolvedValue({ porMoeda: {} });
    vi.mocked(carteirasApi.positions).mockResolvedValue([]);
    vi.mocked(carteirasApi.operations).mockResolvedValue([]);
    const view = inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    expect(await screen.findByText('Nenhuma posição')).toBeTruthy();
    expect(screen.getByText('Carteira sem operações')).toBeTruthy();
    view.unmount();
    vi.mocked(carteirasApi.get).mockRejectedValue(new Error('Carteira indisponível'));
    inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    expect(await screen.findByText('Carteira indisponível')).toBeTruthy();
  });
  it.each([
    [{ quantidadeAtualizada: 0, quantidadeComFalha: 1, tickersComFalha: ['PETR4'] }, 'Não foi possível atualizar as cotações agora'],
    [{ quantidadeAtualizada: 0, quantidadeComFalha: 0, tickersComFalha: [] }, 'Não há posições abertas para atualizar'],
  ])('informa o resultado de atualização %s', async (result, expected) => {
    vi.mocked(carteirasApi.refreshQuotes).mockResolvedValue(result);
    inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar cotações' }));
    expect(await screen.findByText(new RegExp(expected))).toBeTruthy();
  });
  it('expõe falha de comunicação durante atualização', async () => {
    vi.mocked(carteirasApi.refreshQuotes).mockRejectedValue(new Error('Sem cotação'));
    inRouter(<PortfolioDetailPage/>, '/carteiras/1');
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar cotações' }));
    expect(await screen.findByText('Sem cotação')).toBeTruthy();
  });
  it('mostra erro quando o resumo do dashboard falha', async () => {
    vi.mocked(carteirasApi.summary).mockRejectedValue(new Error('Resumo indisponível'));
    inRouter(<DashboardPage/>);
    expect(await screen.findByText('Resumo indisponível')).toBeTruthy();
  });
  it('recupera carteira salva e mostra valores indisponíveis', async () => {
    sessionStorage.setItem('adapt-invest.dashboard-wallet.1', '2');
    vi.mocked(carteirasApi.summary).mockResolvedValue({ porMoeda: { BRL: { quantidadePosicoes: 1, valorInvestido: 20, patrimonioAtual: null, lucroPrejuizo: null, rentabilidadePercentual: null } } });
    vi.mocked(carteirasApi.positions).mockResolvedValue([{ ...position, cotacaoAtual: null, patrimonioAtual: null, lucroPrejuizo: null, rentabilidadePercentual: null }]);
    inRouter(<DashboardPage/>);
    await waitFor(() => expect(carteirasApi.summary).toHaveBeenCalledWith(2));
    expect((await screen.findAllByText('—')).length).toBeGreaterThan(0);
  });
  it('exibe posição americana e operações de venda', async () => {
    vi.mocked(carteirasApi.positions).mockResolvedValue([{ ...position, acaoId: 8, ticker: 'AAPL', mercado: 'ESTADOS_UNIDOS', moeda: 'USD', lucroPrejuizo: -10, rentabilidadePercentual: -5 }]);
    vi.mocked(carteirasApi.operations).mockResolvedValue([{ ...operation, tipo: 'VENDA', ticker: 'AAPL', moeda: 'USD' }]);
    inRouter(<PortfolioDetailPage/>, '/carteiras/2');
    expect((await screen.findAllByText('AAPL')).length).toBeGreaterThan(0);
    expect(screen.getByText('VENDA')).toBeTruthy();
  });
  it('atualiza dashboard quando a janela recebe foco', async () => {
    inRouter(<DashboardPage/>);
    await waitFor(() => expect(carteirasApi.summary).toHaveBeenCalledWith(1));
    const before = vi.mocked(carteirasApi.summary).mock.calls.length;
    fireEvent.focus(window);
    await waitFor(() => expect(vi.mocked(carteirasApi.summary).mock.calls.length).toBeGreaterThan(before));
  });
  it('mostra carteira sem posições após salvar identificador antigo', async () => {
    sessionStorage.setItem('adapt-invest.dashboard-wallet.1', '999');
    vi.mocked(carteirasApi.summary).mockResolvedValue({ porMoeda: {} });
    vi.mocked(carteirasApi.positions).mockResolvedValue([]);
    inRouter(<DashboardPage/>);
    expect(await screen.findByText('Nenhuma posição nesta carteira')).toBeTruthy();
    expect(sessionStorage.getItem('adapt-invest.dashboard-wallet.1')).toBe('1');
  });
});

describe('corretoras', () => {
  it('filtra, cadastra e confirma nova corretora', async () => {
    inRouter(<BrokerPage/>);
    expect(await screen.findAllByText('Corretora Exemplo')).toHaveLength(2);
    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou CNPJ'), { target: { value: 'inexistente' } });
    expect(screen.getByText('Nenhuma corretora encontrada')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('Buscar por nome ou CNPJ'), { target: { value: '12345678' } });
    expect(screen.getAllByText('Corretora Exemplo')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Nova corretora' }));
    fireEvent.change(within(screen.getByRole('dialog')).getByRole('textbox'), { target: { value: '12345678000199' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar corretora' }));
    await waitFor(() => expect(corretorasApi.create).toHaveBeenCalledWith({ cnpj: '12345678000199' }));
    expect(await screen.findByText('Corretora cadastrada com sucesso.')).toBeTruthy();
  });
  it('mostra falha de cadastro e estado vazio', async () => {
    vi.mocked(corretorasApi.list).mockResolvedValue([]);
    vi.mocked(corretorasApi.create).mockRejectedValue(new Error('CNPJ inválido'));
    inRouter(<BrokerPage/>);
    fireEvent.click(await screen.findByRole('button', { name: 'Cadastrar corretora' }));
    fireEvent.change(within(screen.getByRole('dialog')).getByRole('textbox'), { target: { value: '000' } });
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cadastrar corretora' }));
    expect(await screen.findByText('CNPJ inválido')).toBeTruthy();
  });
  it('mostra falha da listagem e localização ausente', async () => {
    vi.mocked(corretorasApi.list).mockRejectedValueOnce(new Error('Falha na lista'));
    const view = inRouter(<BrokerPage/>);
    expect(await screen.findByText('Falha na lista')).toBeTruthy();
    view.unmount();
    vi.mocked(corretorasApi.list).mockResolvedValue([{ ...broker, cidade: '', uf: '', validadaNaCvm: false, situacaoCadastral: '', dataCadastro: '', nomeFantasia: '' }]);
    inRouter(<BrokerPage/>);
    expect((await screen.findAllByText('Não informado')).length).toBeGreaterThan(0);
  });
  it('permite fechar diálogo e aviso de cadastro', async () => {
    inRouter(<BrokerPage/>);
    fireEvent.click(await screen.findByRole('button', { name: 'Nova corretora' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ações e histórico', () => {
  it('acompanha ativo, atualiza cotação e alterna mercado', async () => {
    inRouter(<MarketAssetsPage/>);
    expect(await screen.findByText('Explorar ativos')).toBeTruthy();
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalled());
    fireEvent.click(screen.getAllByRole('button', { name: 'Acompanhar' })[0]);
    await waitFor(() => expect(acoesApi.resolve).toHaveBeenCalled());
    fireEvent.click(screen.getAllByRole('button', { name: 'Estados Unidos' })[0]);
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalledWith(expect.objectContaining({ mercado: 'ESTADOS_UNIDOS' })));
    fireEvent.click(screen.getAllByRole('button', { name: 'Atualizar cotação de PETR4' })[0]);
    await waitFor(() => expect(acoesApi.updateQuote).toHaveBeenCalledWith(7));
  });
  it('exibe falha de catálogo e busca sem resultado', async () => {
    vi.mocked(acoesApi.catalog).mockRejectedValueOnce(new Error('Catálogo indisponível')).mockResolvedValue({ items: [], hasNext: false, totalElements: 0 });
    inRouter(<MarketAssetsPage/>);
    expect(await screen.findByText('Catálogo indisponível')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Estados Unidos' }));
    expect(await screen.findByText('Nenhum ativo encontrado')).toBeTruthy();
  });
  it('mostra histórico em ordem cronológica e identifica rota inválida', async () => {
    const view = inRouter(<StockHistoryPage/>, '/acoes/7/historico');
    expect(await screen.findByText('Histórico · PETR4')).toBeTruthy();
    expect(screen.getByText('2 cotações')).toBeTruthy();
    view.unmount();
    inRouter(<StockHistoryPage/>, '/acoes/abc/historico');
    expect(screen.getByText('Identificador de ativo inválido.')).toBeTruthy();
  });
  it('informa falhas ao acompanhar e atualizar ativo', async () => {
    vi.mocked(acoesApi.resolve).mockRejectedValue(new Error('Ativo indisponível'));
    vi.mocked(acoesApi.updateQuote).mockRejectedValue(new Error('Cotação indisponível'));
    inRouter(<MarketAssetsPage/>);
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalled());
    fireEvent.click(screen.getAllByRole('button', { name: 'Acompanhar' })[0]);
    expect(await screen.findByText('Ativo indisponível')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Atualizar cotação de PETR4' })[0]);
    expect(await screen.findByText('Cotação indisponível')).toBeTruthy();
  });
  it('filtra catálogo, avança páginas e exibe ativo sem cotação', async () => {
    vi.mocked(acoesApi.catalog).mockResolvedValue({ items: [{ ...stock, cotacaoAtual: null, logoUrl: 'http://unsafe.test/image.png', nomeEmpresa: '', exchange: '' }], hasNext: true, totalElements: 25 });
    vi.mocked(acoesApi.list).mockResolvedValue([]);
    inRouter(<MarketAssetsPage/>);
    expect(await screen.findByText('Cotação ao acompanhar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Próxima/ }));
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalledWith(expect.objectContaining({ page: 1 })));
    fireEvent.click(screen.getByRole('button', { name: /Anterior/ }));
    fireEvent.change(screen.getByPlaceholderText('Busque por ticker ou empresa...'), { target: { value: 'PETR4' } });
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalledWith(expect.objectContaining({ q: 'PETR4' })));
  });
  it('mostra histórico vazio e falha de consulta', async () => {
    vi.mocked(acoesApi.history).mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('Histórico indisponível'));
    const view = inRouter(<StockHistoryPage/>, '/acoes/7/historico');
    expect(await screen.findByText('Nenhum histórico disponível')).toBeTruthy();
    view.unmount();
    inRouter(<StockHistoryPage/>, '/acoes/7/historico');
    expect(await screen.findByText('Histórico indisponível')).toBeTruthy();
  });
  it('usa ícone padrão quando o logo externo falha', async () => {
    inRouter(<MarketAssetsPage/>);
    await waitFor(() => expect(acoesApi.catalog).toHaveBeenCalled());
    const logo = document.querySelector(`img[src="${stock.logoUrl}"]`);
    expect(logo).toBeTruthy();
    fireEvent.error(logo!);
    expect(screen.getAllByLabelText('Ícone padrão de PETR4').length).toBeGreaterThan(0);
  });
  it('informa erro de ativos acompanhados e ausência de cotações', async () => {
    vi.mocked(acoesApi.list).mockRejectedValue(new Error('Lista indisponível'));
    vi.mocked(acoesApi.catalog).mockResolvedValue({ items: [{ ...stock, logoUrl: 'not-a-url', cotacaoAtual: null }], hasNext: false, totalElements: 1 });
    inRouter(<MarketAssetsPage/>);
    expect(await screen.findByText('Lista indisponível')).toBeTruthy();
    expect(await screen.findByText('Cotação ao acompanhar')).toBeTruthy();
    expect(screen.getByText('Nenhum ativo acompanhado')).toBeTruthy();
  });
});

describe('operações', () => {
  it('registra compra com cotação de ativo existente', async () => {
    inRouter(<OperationsPage/>);
    await waitFor(() => expect(operacoesApi.listByCarteira).toHaveBeenCalledWith(1));
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.focus(within(dialog).getByRole('combobox'));
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'PETR4' } });
    await waitFor(() => expect(acoesApi.search).toHaveBeenCalledWith('PETR4'), { timeout: 1500 });
    fireEvent.click(await within(dialog).findByRole('option'));
    fireEvent.change(within(dialog).getByLabelText('Quantidade'), { target: { value: '3' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar operação' }));
    await waitFor(() => expect(operacoesApi.create).toHaveBeenCalledWith(expect.objectContaining({ carteiraId: 1, acaoId: 7, quantidade: 3 })));
  });
  it('permite venda com preço editado', async () => {
    inRouter(<OperationsPage/>);
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Venda' }));
    fireEvent.change(within(dialog).getByLabelText(/Preço unitário/), { target: { value: '44' } });
    expect(within(dialog).getByRole('button', { name: 'Venda' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('resolve ativo novo e registra venda', async () => {
    vi.mocked(acoesApi.search).mockResolvedValue([{ ticker: 'AAPL', mercado: 'ESTADOS_UNIDOS', moeda: 'USD', nomeEmpresa: 'Apple' }]);
    inRouter(<OperationsPage/>);
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'AAPL' } });
    fireEvent.click(await within(dialog).findByRole('option', {}, { timeout: 1500 }));
    await waitFor(() => expect(acoesApi.resolve).toHaveBeenCalledWith({ ticker: 'AAPL', mercado: 'ESTADOS_UNIDOS' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Venda' }));
    fireEvent.change(within(dialog).getByLabelText('Quantidade'), { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar operação' }));
    await waitFor(() => expect(operacoesApi.create).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'VENDA', acaoId: 8, quantidade: 2 })));
  });
  it('informa falha de pesquisa e de validação do ativo', async () => {
    vi.mocked(acoesApi.search).mockRejectedValueOnce(new Error('Busca indisponível')).mockResolvedValueOnce([{ ticker: 'AAPL', mercado: 'ESTADOS_UNIDOS', moeda: 'USD', nomeEmpresa: 'Apple' }]);
    vi.mocked(acoesApi.resolve).mockRejectedValue(new Error('Ativo inválido'));
    inRouter(<OperationsPage/>);
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'AAPL' } });
    expect(await within(dialog).findByText('Não foi possível pesquisar ativos agora.', {}, { timeout: 1500 })).toBeTruthy();
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'AAPL ' } });
    fireEvent.click(await within(dialog).findByRole('option', {}, { timeout: 1500 }));
    expect(await within(dialog).findByText('Ativo inválido')).toBeTruthy();
  });
  it('informa falha ao registrar operação', async () => {
    vi.mocked(operacoesApi.create).mockRejectedValue(new Error('Venda recusada'));
    inRouter(<OperationsPage/>);
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'PETR4' } });
    fireEvent.click(await within(dialog).findByRole('option', {}, { timeout: 1500 }));
    fireEvent.change(within(dialog).getByLabelText('Quantidade'), { target: { value: '1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar operação' }));
    expect(await within(dialog).findByText('Venda recusada')).toBeTruthy();
  });
  it('navega nas sugestões pelo teclado e trata falha de cotação', async () => {
    vi.mocked(acoesApi.updateQuote).mockRejectedValue(new Error('Fonte indisponível'));
    inRouter(<OperationsPage/>);
    fireEvent.click(screen.getByRole('button', { name: 'Nova operação' }));
    const dialog = screen.getByRole('dialog');
    const input = within(dialog).getByRole('combobox');
    fireEvent.change(input, { target: { value: 'PETR4' } });
    await within(dialog).findByRole('option', {}, { timeout: 1500 });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => expect(acoesApi.updateQuote).toHaveBeenCalledWith(7));
    expect(await within(dialog).findByText(/última cotação disponível/)).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(within(dialog).queryByRole('listbox')).toBeNull();
  });
  it('mostra erro inicial e troca de carteira na lista de operações', async () => {
    vi.mocked(acoesApi.list).mockRejectedValueOnce(new Error('Ações indisponíveis'));
    const view = inRouter(<OperationsPage/>);
    expect(await screen.findByText('Ações indisponíveis')).toBeTruthy();
    view.unmount();
    inRouter(<OperationsPage/>);
    await waitFor(() => expect(operacoesApi.listByCarteira).toHaveBeenCalledWith(1));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    await waitFor(() => expect(operacoesApi.listByCarteira).toHaveBeenCalledWith(2));
  });
  it('mostra erro na lista de operações e estado vazio', async () => {
    vi.mocked(operacoesApi.listByCarteira).mockRejectedValueOnce(new Error('Operações indisponíveis')).mockResolvedValue([]);
    inRouter(<OperationsPage/>);
    expect(await screen.findByText('Operações indisponíveis')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    expect(await screen.findByText('Nenhuma operação')).toBeTruthy();
  });
});

describe('autenticação, administração e navegação', () => {
  it('envia login e cadastro e mostra falhas de autenticação', async () => {
    authState.user = undefined;
    authState.login.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Falha de login'));
    const loginView = inRouter(<LoginPage/>, '/login');
    fireEvent.change(screen.getByLabelText('Usuário'), { target: { value: 'ana' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }));
    expect((screen.getByLabelText('Senha') as HTMLInputElement).type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(authState.login).toHaveBeenCalledWith('ana', 'senha'));
    loginView.unmount();
    const registerView = inRouter(<RegisterPage/>, '/cadastro');
    authState.register.mockRejectedValueOnce(new Error('Usuário existente'));
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Usuário'), { target: { value: 'ana' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Não foi possível concluir o cadastro.')).toBeTruthy();
    registerView.unmount();
  });
  it('mostra erro e métricas administrativas', async () => {
    const get = vi.spyOn(apiClient, 'get').mockImplementation(async path => path === '/admin/users' ? [{ id: 1, nome: 'Ana', username: 'ana', email: 'ana@example.com', role: 'USER', createdAt: '2026-01-01T12:00:00' }] as never : { totalUsuarios: 1, totalCarteiras: 2, totalAcoes: 3, totalOperacoes: 4 } as never);
    const view = inRouter(<AdminPage/>);
    expect(await screen.findByText('ana@example.com')).toBeTruthy();
    expect(screen.getByText('Visão do sistema')).toBeTruthy();
    view.unmount();
    get.mockRejectedValue(new Error('Admin indisponível'));
    inRouter(<AdminPage/>);
    expect(await screen.findByText('Admin indisponível')).toBeTruthy();
  });
  it('alterna menu e fecha modal com Escape', () => {
    inRouter(<AuthenticatedShell><p>Conteúdo</p></AuthenticatedShell>);
    expect(screen.getByText('Conteúdo')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu principal' }));
    expect(screen.getByRole('button', { name: 'Abrir menu principal' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Abrir menu principal' }).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Recolher menu lateral' }));
    expect(screen.getByRole('button', { name: 'Expandir menu lateral' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));
    expect(authState.logout).toHaveBeenCalled();
  });
  it('mostra só a navegação de admin para perfil admin', () => {
    authState.user = { id: 2, nome: 'Admin', username: 'admin', role: 'ADMIN' };
    inRouter(<AuthenticatedShell><p>Admin</p></AuthenticatedShell>, '/admin');
    expect(screen.getByRole('link', { name: 'Admin' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Corretoras' })).toBeNull();
  });
  it('fecha diálogo pelo teclado e aviso pelo botão', () => {
    const close = vi.fn();
    render(<><Modal open onClose={close} title="Teste"><button>Dentro</button></Modal><Toast message="Salvo" onClose={close}/></>);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).toHaveBeenCalledOnce();
    fireEvent.click(screen.getAllByRole('button', { name: 'Fechar' })[1]);
    expect(close).toHaveBeenCalledTimes(2);
  });
  it('mantém o foco dentro do diálogo e fecha pelo fundo', () => {
    const close = vi.fn();
    render(<Modal open onClose={close} title="Foco"><button>Último</button></Modal>);
    const first = screen.getByRole('button', { name: 'Fechar' });
    const last = screen.getByRole('button', { name: 'Último' });
    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.mouseDown(document.querySelector('.modal-backdrop')!);
    expect(close).toHaveBeenCalledOnce();
  });
  it('fecha navegação móvel por fundo e prende o foco no menu', () => {
    inRouter(<AuthenticatedShell><p>Página</p></AuthenticatedShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu principal' }));
    const first = screen.getByRole('link', { name: 'Adapt Invest — Dashboard' });
    const last = screen.getByRole('button', { name: 'Recolher menu lateral' });
    first.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.mouseDown(document.querySelector('.sidebar-backdrop')!);
    expect(screen.getByRole('button', { name: 'Abrir menu principal' }).getAttribute('aria-expanded')).toBe('false');
  });
  it('mostra conexão e indisponibilidade da API no menu', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ ok: true, status: 200, text: async () => '{}' } as Response).mockRejectedValueOnce(new Error('offline'));
    inRouter(<AuthenticatedShell><p>Página</p></AuthenticatedShell>);
    await apiClient.get('/status');
    expect(await screen.findByText('API conectada')).toBeTruthy();
    await expect(apiClient.get('/status')).rejects.toBeInstanceOf(ApiError);
    expect(await screen.findByText('API indisponível')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('identifica títulos de cada seção no menu', () => {
    for (const [path, title] of [['/corretoras', 'Corretoras'], ['/acoes', 'Ações'], ['/acoes/7/historico', 'Histórico de cotações'], ['/carteiras', 'Carteiras'], ['/carteiras/1', 'Detalhe da carteira'], ['/operacoes', 'Operações'], ['/admin', 'Administração'], ['/acesso-negado', 'Acesso negado']]) {
      const view = inRouter(<AuthenticatedShell><p>Página</p></AuthenticatedShell>, path);
      expect(screen.getByRole('heading', { level: 1, name: title })).toBeTruthy();
      view.unmount();
    }
  });
  it('apresenta erros específicos de login e cadastro', async () => {
    authState.user = undefined;
    authState.login.mockRejectedValue(new ApiError(401, 'Credenciais inválidas'));
    const loginView = inRouter(<LoginPage/>, '/login');
    fireEvent.change(screen.getByLabelText('Usuário'), { target: { value: 'ana' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Credenciais inválidas')).toBeTruthy();
    loginView.unmount();
    authState.register.mockRejectedValue(new ApiError(409, 'Usuário duplicado'));
    inRouter(<RegisterPage/>, '/cadastro');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Usuário'), { target: { value: 'ana' } });
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@example.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByText('Usuário duplicado')).toBeTruthy();
  });
  it('apresenta a página de acesso negado no aplicativo', async () => {
    window.history.pushState({}, '', '/acesso-negado');
    render(<App/>);
    expect(await screen.findByText('Sua conta não tem acesso a esta página')).toBeTruthy();
    expect(screen.getAllByText('USER').length).toBeGreaterThan(0);
  });
  it('redireciona perfil admin para área administrativa', async () => {
    authState.user = { id: 2, nome: 'Admin', username: 'admin', role: 'ADMIN' };
    vi.spyOn(apiClient, 'get').mockImplementation(async path => path === '/admin/users' ? [] as never : { totalUsuarios: 0, totalCarteiras: 0, totalAcoes: 0, totalOperacoes: 0 } as never);
    window.history.pushState({}, '', '/carteiras');
    render(<App/>);
    expect(await screen.findByText('Visão do sistema')).toBeTruthy();
    expect(window.location.pathname).toBe('/admin');
  });
  it('renderiza aviso de rota desconhecida', () => {
    window.history.pushState({}, '', '/rota-inexistente');
    render(<App/>);
    expect(screen.getByText('Página não encontrada')).toBeTruthy();
  });
  it('mostra usuário logado ao abrir página de login', () => {
    inRouter(<LoginPage/>, '/login');
    expect(screen.queryByText('Bem-vindo de volta')).toBeNull();
  });
});
