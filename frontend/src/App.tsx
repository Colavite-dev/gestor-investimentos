import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { LayoutDashboard, ShieldAlert, WalletCards } from 'lucide-react';
import { AuthProvider, ProtectedRoute, useAuth } from './auth';
import { LoginPage, RegisterPage } from './auth-pages';
import { AdminPage } from './admin';
import { BrokerPage } from './broker-page';
import { AuthenticatedShell } from './components/app-shell';
import { EmptyState } from './components/ui';
import { MarketAssetsPage } from './market-assets';
import { StockHistoryPage } from './stock-history-page';
import { OperationsPage } from './operations-page';
import { DashboardPage, PortfolioDetailPage } from './portfolio-pages';
import { PortfolioListPage } from './portfolio-list-page';
import './styles.css';
import './distribution.css';
import './market-enhancements.css';
import './access-denied.css';

function AccessDenied() {
  const { user } = useAuth();
  const role = user?.role ?? 'USER';

  return <div className="page access-denied-page">
    <section className="access-denied-card" aria-labelledby="access-denied-title">
      <div className="access-denied-icon" aria-hidden="true"><ShieldAlert size={30}/></div>
      <p className="access-denied-code">Erro 403 · Acesso restrito</p>
      <h2 id="access-denied-title">Sua conta não tem acesso a esta página</h2>
      <p className="access-denied-description">A área administrativa é exclusiva para contas com perfil ADMIN. Você pode continuar usando suas carteiras e operações normalmente.</p>

      <dl className="access-denied-roles">
        <div><dt>Seu perfil</dt><dd>{role}</dd></div>
        <div><dt>Perfil necessário</dt><dd>ADMIN</dd></div>
      </dl>

      <div className="access-denied-actions">
        <Link className="button primary" to="/"><LayoutDashboard size={17} aria-hidden="true"/> Voltar ao dashboard</Link>
        <Link className="button" to="/carteiras"><WalletCards size={17} aria-hidden="true"/> Ver minhas carteiras</Link>
      </div>
      <p className="access-denied-help">Se você acredita que deveria ter esse acesso, solicite a alteração do perfil a um administrador.</p>
    </section>
  </div>;
}

function UserPortal() {
  return <ProtectedRoute><AuthenticatedShell><Routes>
    <Route path="/" element={<DashboardPage/>}/>
    <Route path="/corretoras" element={<BrokerPage/>}/>
    <Route path="/acoes" element={<MarketAssetsPage/>}/>
    <Route path="/acoes/:id/historico" element={<StockHistoryPage/>}/>
    <Route path="/carteiras" element={<PortfolioListPage/>}/>
    <Route path="/carteiras/:id" element={<PortfolioDetailPage/>}/>
    <Route path="/operacoes" element={<OperationsPage/>}/>
    <Route path="/admin" element={<ProtectedRoute adminOnly><AdminPage/></ProtectedRoute>}/>
    <Route path="/acesso-negado" element={<AccessDenied/>}/>
    <Route path="*" element={<EmptyState title="Página não encontrada" description="Use o menu para continuar." action={<Link to="/" className="button primary">Ir para dashboard</Link>}/>} />
  </Routes></AuthenticatedShell></ProtectedRoute>;
}

function AdminPortal() {
  return <ProtectedRoute adminOnly><AuthenticatedShell><Routes>
    <Route path="/admin" element={<AdminPage/>}/>
    <Route path="*" element={<Navigate to="/admin" replace/>}/>
  </Routes></AuthenticatedShell></ProtectedRoute>;
}

function ProtectedApp() {
  const { user } = useAuth();
  return user?.role === 'ADMIN' ? <AdminPortal/> : <UserPortal/>;
}

export default function App() {
  return <BrowserRouter><AuthProvider><Routes><Route path="/login" element={<LoginPage/>}/><Route path="/cadastro" element={<RegisterPage/>}/><Route path="/*" element={<ProtectedApp/>}/></Routes></AuthProvider></BrowserRouter>;
}
