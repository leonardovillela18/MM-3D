import type { Administrator } from "../lib/admin-auth";

export function AdminUsers({ users, current }: { users: Administrator[]; current: string }) {
  return <section className="admin-card admin-users" aria-labelledby="admin-users-title">
    <h2 id="admin-users-title">Administradores</h2>
    <p>Sessão atual: <strong>{current}</strong></p>
    <details className="admin-edit">
      <summary>Adicionar administrador</summary>
      <form className="admin-form admin-credentials" action="/api/admin" method="post">
        <input type="hidden" name="action" value="admin-create" />
        <label>Usuário<input name="username" minLength={3} maxLength={32} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}" autoComplete="off" required /></label>
        <label>Senha inicial<input type="password" name="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
        <button className="button primary">Adicionar administrador</button>
      </form>
      <p>Use de 3 a 32 caracteres no usuário, com letras, números, ponto, hífen ou sublinhado.</p>
    </details>
    {!users.length && <p>Nenhum usuário administrador cadastrado.</p>}
    <ul className="admin-users-list">
      {users.map(user => <li key={user.username}>
        <div className="admin-user-heading">
          <strong>{user.username}</strong>
          <span className={user.active ? "order-status finished" : "order-status"}>{user.active ? "Ativo" : "Desativado"}</span>
          {current === user.username && <small>Você</small>}
        </div>
        <div className="admin-user-actions">
          <details>
            <summary>Alterar senha</summary>
            <form className="admin-form admin-credentials" action="/api/admin" method="post">
              <input type="hidden" name="action" value="admin-password" />
              <input type="hidden" name="username" value={user.username} />
              <label>Nova senha<input type="password" name="password" minLength={8} maxLength={128} autoComplete="new-password" required /></label>
              <button className="button secondary">Salvar senha</button>
            </form>
          </details>
          {current !== user.username && <form action="/api/admin" method="post">
            <input type="hidden" name="action" value={user.active ? "admin-disable" : "admin-enable"} />
            <input type="hidden" name="username" value={user.username} />
            <button className="button secondary" disabled={Boolean(user.active) && users.filter(entry => entry.active).length < 2}>{user.active ? "Desativar" : "Reativar"}</button>
          </form>}
        </div>
      </li>)}
    </ul>
  </section>;
}

