import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { apiClient, ApiError, setUnauthorizedListener, subscribeApiStatus } from '../src/api/client';
import { acoesApi, carteirasApi, corretorasApi, operacoesApi } from '../src/api/modules';
import { AuthProvider, ProtectedRoute, useAuth } from '../src/auth';

function jsonResponse(value: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(value) } as Response;
}
beforeEach(() => { vi.restoreAllMocks(); sessionStorage.clear(); });
afterEach(() => { cleanup(); setUnauthorizedListener(); });

describe('cliente HTTP e rotas da API', () => {
  it('envia token e payload, publica conexão e suporta resposta vazia', async () => {
    sessionStorage.setItem('adapt-invest.token', 'abc');
    const states: boolean[] = [];
    const unsubscribe = subscribeApiStatus(online => states.push(online));
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ id: 1 })).mockResolvedValueOnce({ ok: true, status: 204, text: async () => '' } as Response);
    expect(await apiClient.post('/carteiras', { nome: 'Teste' })).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({ Authorization: 'Bearer abc' });
    expect(fetchMock.mock.calls[0][1]?.body).toBe(JSON.stringify({ nome: 'Teste' }));
    expect(await apiClient.put('/vazio')).toBeUndefined();
    expect(states).toEqual([true, true]);
    unsubscribe();
  });
  it('informa falha de rede e erro de sessão, acionando logout', async () => {
    const states: boolean[] = [];
    subscribeApiStatus(online => states.push(online));
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(jsonResponse({}, 401));
    await expect(apiClient.get('/offline')).rejects.toMatchObject({ status: 503, message: 'Não foi possível conectar ao backend.' });
    sessionStorage.setItem('adapt-invest.token', 'abc');
    const expired = vi.fn(); setUnauthorizedListener(expired);
    await expect(apiClient.get('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
    expect(states).toEqual([false, true]);
  });
  it.each([400, 403, 404, 409, 422, 500])('usa mensagem de erro HTTP %i', async status => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({}, status));
    await expect(apiClient.get('/erro')).rejects.toBeInstanceOf(ApiError);
  });
  it('preserva a mensagem da API e trata JSON inválido', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ message: 'Detalhe do erro' }, 400)).mockResolvedValueOnce({ ok: false, status: 500, text: async () => 'falha não JSON' } as Response);
    await expect(apiClient.get('/erro')).rejects.toMatchObject({ message: 'Detalhe do erro' });
    await expect(apiClient.get('/erro')).rejects.toMatchObject({ message: 'Não foi possível concluir a solicitação.' });
  });
  it('usa as rotas corretas dos módulos', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({} as never);
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({} as never);
    const put = vi.spyOn(apiClient, 'put').mockResolvedValue({} as never);
    await corretorasApi.list(); await corretorasApi.create({ cnpj: '123' });
    await acoesApi.list(); await acoesApi.get(7); await acoesApi.create({ ticker: 'AAPL' }); await acoesApi.search('A&B');
    await acoesApi.catalog({ mercado: 'BRASIL' }); await acoesApi.resolve({ ticker: 'AAPL', mercado: 'ESTADOS_UNIDOS' }); await acoesApi.updateQuote(7); await acoesApi.history(7);
    await carteirasApi.list(); await carteirasApi.get(1); await carteirasApi.create({ nome: 'Nova' }); await carteirasApi.operations(1); await carteirasApi.positions(1); await carteirasApi.summary(1); await carteirasApi.refreshQuotes(1);
    await operacoesApi.get(4); await operacoesApi.create({}); await operacoesApi.listByCarteira(1);
    expect(get).toHaveBeenCalledWith('/acoes/pesquisar?q=A%26B');
    expect(get).toHaveBeenCalledWith('/acoes/catalogo?mercado=BRASIL&q=&page=0&size=20');
    expect(put).toHaveBeenCalledWith('/carteiras/1/atualizar-cotacoes');
    expect(post).toHaveBeenCalledWith('/operacoes', {});
  });
});

function AuthProbe() {
  const { user, ready, login, register, logout } = useAuth();
  return <div><span>{ready ? user?.username || 'sem usuário' : 'carregando'}</span><button onClick={() => void login('ana', 'senha')}>Login</button><button onClick={() => void register('Ana', 'ana', 'a@b.com', 'senha')}>Cadastrar</button><button onClick={logout}>Sair</button></div>;
}
function renderAuth(initialEntry = '/') {
  return render(<MemoryRouter initialEntries={[initialEntry]}><AuthProvider><Routes><Route path="/login" element={<AuthProbe/>}/><Route path="/" element={<><AuthProbe/><ProtectedRoute><div>Área privada</div></ProtectedRoute></>}/><Route path="/admin" element={<ProtectedRoute adminOnly><div>Área admin</div></ProtectedRoute>}/><Route path="/acesso-negado" element={<div>Acesso negado</div>}/></Routes></AuthProvider></MemoryRouter>);
}
describe('sessão e rotas protegidas', () => {
  it('faz login, cadastro e logout', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({ accessToken: 'token', user: { id: 1, username: 'ana', nome: 'Ana', role: 'USER' } } as never).mockResolvedValueOnce({} as never);
    renderAuth('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Login' }));
    expect(await screen.findByText('ana')).toBeTruthy();
    expect(sessionStorage.getItem('adapt-invest.token')).toBe('token');
    fireEvent.click(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith('/auth/register', expect.objectContaining({ email: 'a@b.com' })));
    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(await screen.findByText('sem usuário')).toBeTruthy();
    expect(sessionStorage.getItem('adapt-invest.token')).toBeNull();
  });
  it('restaura sessão e bloqueia perfil comum na área admin', async () => {
    sessionStorage.setItem('adapt-invest.token', 'abc');
    vi.spyOn(apiClient, 'get').mockResolvedValue({ id: 1, username: 'ana', nome: 'Ana', role: 'USER' } as never);
    renderAuth('/admin');
    expect(await screen.findByText('Acesso negado')).toBeTruthy();
  });
  it('permite admin e informa erro fora do provedor', async () => {
    sessionStorage.setItem('adapt-invest.token', 'abc');
    vi.spyOn(apiClient, 'get').mockResolvedValue({ id: 1, username: 'admin', nome: 'Admin', role: 'ADMIN' } as never);
    renderAuth('/admin');
    expect(await screen.findByText('Área admin')).toBeTruthy();
    expect(() => render(<AuthProbe/>)).toThrow('AuthProvider ausente');
  });
});
