import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { apagarDoHistorico, listarHistorico, type ItemHistorico } from '../dados/historico';
import { dataExtenso } from '../normalizar';
import { Documento, Mais } from '../ui/Icones';
import { BotaoGrande, BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';

const quando = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};

/** Ofícios guardados neste celular: abrir de novo para baixar Word/PDF, ou apagar. */
export default function Guardados() {
  const { atualizar, cat } = useApp();
  const nav = useNavigate();
  const [lista, setLista] = useState<ItemHistorico[]>(listarHistorico());
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const fala = lista.length
    ? `Aqui estão os ${lista.length === 1 ? 'ofício guardado' : `${lista.length} ofícios guardados`} neste celular. Toque em abrir para baixar de novo.`
    : 'Ainda não tem nenhum ofício guardado neste celular.';
  useFalaAoAbrir(fala);

  const titulo = (i: ItemHistorico) => i.titulo ?? cat.modelos.find((m) => m.id === i.modeloId)?.titulo ?? 'Ofício';

  return (
    <main className="tela">
      <Topo voltarPara="/" />
      <h1 className="pergunta-titulo">Ofícios guardados</h1>
      <BotaoOuvir texto={fala} />
      {!lista.length && (
        <BotaoGrande icone={<Mais tamanho={36} />} onClick={() => nav('/escolher')}>Fazer um ofício</BotaoGrande>
      )}
      <ul className="lista-guardados">
        {lista.map((i) => (
          <li key={i.id} className="cartao-guardado">
            <div className="guardado-topo">
              <Documento tamanho={40} />
              <div>
                <strong>{titulo(i)}</strong>
                {i.destinatario && <span className="guardado-destino">Para: {i.destinatario}</span>}
                <small>
                  {typeof i.estado.valores.data_iso === 'string' ? `Data do ofício: ${dataExtenso(i.estado.valores.data_iso)} · ` : ''}
                  Feito em {quando(i.quando)}
                </small>
              </div>
            </div>
            {i.assunto && <p className="guardado-assunto">{i.assunto}</p>}
            <div className="linha-acoes">
              <button type="button" className="botao botao-grande tom-principal botao-medio" onClick={() => { atualizar(i.estado); nav('/pronto'); }}>
                <span className="botao-titulo">Abrir e baixar</span>
              </button>
              <button type="button" className="botao botao-grande tom-claro botao-medio" onClick={() => { atualizar(i.estado); nav('/revisao'); }}>
                <span className="botao-titulo">Ver e mudar</span>
              </button>
              {confirmando === i.id ? (
                <button type="button" className="botao botao-link perigo" onClick={() => { apagarDoHistorico(i.id); setLista(listarHistorico()); setConfirmando(null); }}>
                  Toque de novo para apagar
                </button>
              ) : (
                <button type="button" className="botao botao-link" onClick={() => setConfirmando(i.id)}>Apagar</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
