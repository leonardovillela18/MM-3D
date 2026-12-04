import Link from "next/link";
import { adminConfigured, currentAdmin, listAdmins } from "../../lib/admin-auth";


import { getOrderSnapshot } from "../../lib/orders";
import { AdminOrders } from "../../components/admin-orders";

import { AdminUsers } from "../../components/admin-users";

export const metadata = { title: "Painel da loja | MM Impressão 3D", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  senha: "Usuário ou senha inválidos.",
  "admin-dados": "Confira o usuário e use uma senha de pelo menos 8 caracteres.",
  "admin-criado": "Administrador cadastrado.",
  "admin-existe": "Esse nome de usuário já está cadastrado.",
  "admin-senha": "Senha atualizada. As sessões anteriores foram encerradas.",
  "admin-status": "Status do administrador atualizado.",
  "admin-protegido": "O administrador atual e o último administrador ativo não podem ser desativados.", limite: "Muitas tentativas. Aguarde um minuto.",
  salvo: "Mídia publicada na galeria.", removido: "Mídia removida.",
  dados: "Confira os dados do produto e use um nome de cor ainda não cadastrado.",
  "produto-salvo": "Produto salvo no catálogo.", "cor-adicionada": "Cor adicionada. Envie a foto correspondente na seção de mídia.",
  invalido: "Escolha um arquivo JPG, PNG, WebP, MP4 ou WebM de até 12 MB e uma cor válida.",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string; aba?: string }> }) {
  const { status, aba } = await searchParams;
  const message = status && Object.hasOwn(messages, status) ? messages[status] : null;
  const admin = await currentAdmin();
  if (!admin) return <main className="wrap admin-login page-enter">
    <Link href="/">← Voltar à loja</Link>
    <h1>Painel da loja</h1>
    {message && <p role="status">{message}</p>}
    {(await adminConfigured()) ? <form className="admin-form" action="/api/admin" method="post">
      <input type="hidden" name="action" value="login" />
      <label>Usuário<input name="username" autoComplete="username" maxLength={32} required /></label>
      <label>Senha<input type="password" name="password" autoComplete="current-password" maxLength={128} required /></label>
      <button className="button primary">Entrar</button>
    </form> : <p>Configure ADMIN_PASSWORD e ADMIN_SESSION_SECRET no ambiente para habilitar o acesso.</p>}
  </main>;

  const users = aba === "usuarios";
  return <main className="wrap admin-page page-enter">
    <header className="admin-header">
      <div><Link href="/">← Voltar à loja</Link><h1>{users ? "Usuários" : "Pedidos da loja"}</h1></div>
      <form action="/api/admin" method="post"><input type="hidden" name="action" value="logout" /><button className="button secondary">Sair</button></form>
    </header>
    <nav className="admin-nav" aria-label="Administração">
      <Link href="/#produtos">Editar catálogo</Link>
      <Link href="/admin" aria-current={users ? undefined : "page"}>Pedidos</Link>
      <Link href="/admin?aba=usuarios" aria-current={users ? "page" : undefined}>Usuários</Link>
    </nav>
    {message && <p role="status" className="admin-status">{message}</p>}
    {users ? <AdminUsers users={await listAdmins()} current={admin.username} /> : <AdminOrders initial={await getOrderSnapshot()} />}
  </main>;
}
