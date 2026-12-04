"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { money } from "../lib/catalog";
import { formatEstimate, orderStages, type StoreOrder } from "../lib/order-types";

type Snapshot = { orders: StoreOrder[]; now: number };
const date = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

function age(start: number, end: number) {
  const minutes = Math.max(0, Math.floor((end - start) / 60_000));
  if (!minutes) return "Agora";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

export function AdminOrders({ initial }: { initial: Snapshot }) {
  const [snapshot, setSnapshot] = useState(initial);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const mutation = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let stopped = false;
    let controller: AbortController | undefined;
    async function refresh() {
      if (mutation.current || controller) return;
      const current = revision.current;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/admin/pedidos", { cache: "no-store", signal: request.signal });
        if (!response.ok) throw new Error("Orders unavailable");
        const data: Snapshot = await response.json();
        if (!stopped && !mutation.current && current === revision.current) {
          setSnapshot(data);
          setError("");
        }
      } catch {
        if (!stopped && current === revision.current) setError("Atualização indisponível. Verifique a sessão do painel.");
      } finally {
        controller = undefined;
      }
    }
    const timer = setInterval(refresh, 5000);
    return () => { stopped = true; clearInterval(timer); controller?.abort(); };
  }, []);

  async function changeStatus(event: FormEvent<HTMLFormElement>, order: StoreOrder) {
    event.preventDefault();
    if (mutation.current) return;
    const form = new FormData(event.currentTarget);
    mutation.current = true;
    revision.current++;
    setPending(order.id);
    setError("");
    try {
      const response = await fetch("/api/admin/pedidos", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, status: form.get("status"), estimatedDate: form.get("estimatedDate") || null }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível atualizar o pedido.");
        return;
      }
      setSnapshot(result);
    } catch {
      setError("Não foi possível alterar o status do pedido.");
    } finally {
      mutation.current = false;
      setPending("");
    }
  }

  return <section className="admin-orders" aria-labelledby="admin-orders-title">
    <div className="orders-heading"><h2 id="admin-orders-title">Pedidos</h2><span>Atualiza a cada 5 segundos</span></div>
    {error && <p role="alert">{error}</p>}
    {snapshot.orders.length ? <div className="orders-scroll" tabIndex={0} role="region" aria-label="Tabela de pedidos">
      <table role="table">
        <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Pedido</th><th role="columnheader" scope="col">Cliente e produtos</th><th role="columnheader" scope="col">Total</th><th role="columnheader" scope="col">Status</th><th role="columnheader" scope="col">Tempo desde o pedido</th><th role="columnheader" scope="col">Ações</th></tr></thead>
        <tbody role="rowgroup">{snapshot.orders.map(order => <tr role="row" key={order.id}>
          <td role="cell"><strong>#{order.id.slice(0, 8).toUpperCase()}</strong><small>{date.format(order.createdAt)}</small></td>
          <td role="cell"><strong>{order.customerName}</strong><small>{order.items.map(item => `${item.quantity}× ${item.product} (${item.color})`).join(" · ")}</small></td>
          <td role="cell"><span className="order-mobile-label" aria-hidden="true">Total</span>{money.format(order.total / 100)}</td>
          <td role="cell"><span className="order-mobile-label" aria-hidden="true">Status</span>
            <span className={`order-status ${order.status}`}>{orderStages[order.status]}</span>
            {order.estimatedDate && <small>Previsão: {formatEstimate(order.estimatedDate)}</small>}
          </td>
          <td role="cell"><span className="order-mobile-label" aria-hidden="true">Tempo desde o pedido</span>{age(order.createdAt, snapshot.now)}</td>
          <td role="cell">
            <form key={`${order.status}:${order.estimatedDate}`} className="tracking-form" onSubmit={event => changeStatus(event, order)}>
              <label>Etapa<select name="status" defaultValue={order.status}>{Object.entries(orderStages).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
              <label>Previsão de conclusão<input name="estimatedDate" type="date" defaultValue={order.estimatedDate ?? ""} /></label>
              <button className="button secondary" disabled={Boolean(pending)}>{pending === order.id ? "Salvando…" : "Salvar acompanhamento"}</button>
            </form>
          </td>        </tr>)}</tbody>
      </table>
    </div> : <p>Pedidos iniciados pelo carrinho aparecerão aqui como pendentes.</p>}
  </section>;
}



