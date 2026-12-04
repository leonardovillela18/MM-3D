import Link from "next/link";
import { ArrowLeft, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { currentCustomer } from "../../lib/customer-auth";
import { isAdmin } from "../../lib/admin-auth";
import { getOrders } from "../../lib/orders";
import { money } from "../../lib/catalog";
import { formatEstimate, orderStages } from "../../lib/order-types";

export const metadata = { title: "Minha conta | MM Impressão 3D", robots: { index: false, follow: false } };

const errors: Record<string, string> = {
  invalido: "Confira os dados. Use um e-mail válido e uma senha com pelo menos 8 caracteres.",
  senha: "E-mail ou senha inválidos.", cadastro: "Não foi possível usar esse e-mail. Tente entrar na sua conta.",
  limite: "Muitas tentativas. Aguarde um minuto e tente novamente.",
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ status?: string; next?: string; mode?: string }> }) {
  const { status, next, mode } = await searchParams;
  const [customer, admin] = await Promise.all([currentCustomer(), isAdmin()]);
  const message = status && Object.hasOwn(errors, status) ? errors[status] : null;
  const destination = next === "carrinho" ? "/carrinho" : "/";
  const orders = customer ? await getOrders(customer.id) : [];

  return <main className={customer ? "wrap account-page page-enter" : "wrap account-page account-page-guest page-enter"}>
    <div>
      <Link className="back-link" href={destination}><ArrowLeft size={18} /> {next === "carrinho" ? "Voltar ao carrinho" : "Voltar ao início"}</Link>
      <div className="account-heading"><UserRound /><h1>Minha conta</h1></div>
      {message && <p role="alert" className="admin-status">{message}</p>}
      {customer ? <>
        <div className="account-signed"><div><h2>Olá, {customer.name}!</h2><p>{customer.email}</p></div>
          <form action="/api/conta" method="post"><input type="hidden" name="action" value="logout" /><button className="button secondary"><LogOut /> Sair</button></form>
        </div>
        <section id="pedidos" className="tracking-orders" aria-labelledby="tracking-heading">
          <h2 id="tracking-heading">Acompanhar meus pedidos</h2>
          {orders.length ? <ul>{orders.map(order => <li key={order.id} className="tracking-order">
            <div className="tracking-order-head">
              <strong>Pedido #{order.id.slice(0, 8).toUpperCase()}</strong>
              <span className={`order-status ${order.status}`}>{orderStages[order.status]}</span>
            </div>
            <ul className="tracking-items">{order.items.map(item => <li key={`${item.productId}:${item.variantId}`}>{item.quantity} × {item.product} · {item.color}</li>)}</ul>
            <div className="tracking-order-footer">
              <p>{order.finishedAt ? <>Concluído em <strong>{new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(order.finishedAt)}</strong></> :
                <>Previsão de conclusão: <strong>{order.estimatedDate ? formatEstimate(order.estimatedDate) : "A definir pela loja"}</strong></>}</p>
              <strong>{money.format(order.total / 100)}</strong>
            </div>
          </li>)}</ul> : <p>Seus pedidos aparecem aqui quando você inicia o atendimento pelo carrinho.</p>}
        </section>
      </> : <div className="account-entry">
        <section className="admin-card">
          <h2>Entrar</h2>
          <form className="admin-form" action="/api/conta" method="post">
            <input type="hidden" name="action" value="login" /><input type="hidden" name="next" value={destination} />
            <label>E-mail<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
            <label>Senha<input type="password" name="password" autoComplete="current-password" minLength={8} maxLength={128} required /></label>
            <button className="button primary">Entrar</button>
          </form>
          <details className="account-registration" open={mode === "cadastro" || undefined}>
            <summary>Criar conta</summary>
            <div className="admin-card">
              <h2>Criar conta</h2>
              <form className="admin-form" action="/api/conta" method="post">
                <input type="hidden" name="action" value="register" /><input type="hidden" name="next" value={destination} />
                <label>Nome<input type="text" name="name" autoComplete="name" minLength={2} maxLength={80} required /></label>
                <label>E-mail<input type="email" name="email" autoComplete="email" maxLength={254} required /></label>
                <label>Senha<input type="password" name="password" autoComplete="new-password" minLength={8} maxLength={128} required /></label>
                <button className="button primary">Criar minha conta</button>
              </form>
            </div>
          </details>
        </section>
      </div>}
      <Link className="back-link admin-access" href="/admin"><ShieldCheck size={18} /> {admin ? "Abrir painel da loja" : "Acesso administrativo"}</Link>
    </div>
  </main>;
}
