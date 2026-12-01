import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { entidadePelaFala, entidadesDoMunicipio, querOutra, rotuloEntidade } from '../dados/catalogo';
import { semAcento } from '../normalizar/texto';
import { tipoDaEntidade } from '../normalizar';
import type { Entidade, PerguntaFalar } from '../tipos';
import { falar } from '../voz/falar';
import { Mais } from '../ui/Icones';
import { BotaoGrande, BotaoOuvir, Topo, useFalaAoAbrir } from '../ui/componentes';
import { BotaoMicrofone, useEscuta } from '../ui/Microfone';
import { Falar } from './Pergunta';

type Passo =
  | { tipo: 'lista' }
  | { tipo: 'nome'; existente?: Entidade } // nome completo (cooperativa nova, ou cadastrada só com a sigla)
  | { tipo: 'sigla'; nome: string };

const slug = (s: string) => semAcento(s.toLowerCase()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

/** Passo 2: cooperativa do município (da lista, ou outra falada na hora). */
export default function Cooperativa() {
  const { ents, municipio, escolherEntidade, salvarEntidade } = useApp();
  const nav = useNavigate();
  const escuta = useEscuta();
  const lista = municipio ? entidadesDoMunicipio(ents, municipio.id) : [];
  const [passo, setPasso] = useState<Passo>(() => (lista.length ? { tipo: 'lista' } : { tipo: 'nome' }));

  const fala = lista.length
    ? `Qual é a cooperativa de ${municipio?.nome}? Toque no nome. Se não estiver aqui, toque em outra cooperativa.`
    : `Ainda não tenho cooperativa cadastrada em ${municipio?.nome}.`;
  useFalaAoAbrir(passo.tipo === 'lista' ? fala : null);

  if (!municipio) return <Navigate to="/municipio" replace />;

  const concluir = (e: Entidade) => {
    escolherEntidade(e.id);
    nav('/escolher');
  };

  const escolher = (e: Entidade) => {
    escuta.cancelar();
    if (!e.nome.trim()) { escolherEntidade(e.id); setPasso({ tipo: 'nome', existente: e }); return; }
    concluir(e);
  };

  if (passo.tipo === 'nome') {
    const existente = passo.existente;
    const p: PerguntaFalar = existente
      ? {
          id: 'nome-coop', tipo: 'falar', campo: 'nome', normalizar: 'orgao', opcional: true,
          texto: `Nome completo da ${existente.sigla}`,
          fala: `Me fala o nome completo da ${existente.sigla}, do jeito que está no documento da cooperativa. Se não souber, toque em pular, que fica só a sigla.`,
        }
      : {
          id: 'nome-coop', tipo: 'falar', campo: 'nome', normalizar: 'orgao',
          texto: 'Nome da cooperativa',
          fala: `${lista.length ? '' : `Ainda não tenho cooperativa cadastrada em ${municipio.nome}. `}Me fala o nome completo da cooperativa.`,
        };
    return (
      <main className="tela">
        <Topo aoVoltar={() => (lista.length ? setPasso({ tipo: 'lista' }) : nav('/municipio'))} />
        <p className="rotulo-pequeno">{municipio.nome}</p>
        <div className="pergunta" key={p.id + (existente?.id ?? 'nova')}>
          <Falar p={p} dados={{}} aoResponder={(nome) => {
            if (existente) {
              const atualizada = { ...existente, nome };
              if (nome) salvarEntidade(atualizada);
              concluir(atualizada);
            } else if (nome) {
              setPasso({ tipo: 'sigla', nome });
            }
          }} />
        </div>
      </main>
    );
  }

  if (passo.tipo === 'sigla') {
    const p: PerguntaFalar = {
      id: 'sigla-coop', tipo: 'falar', campo: 'sigla', normalizar: 'sigla', opcional: true,
      texto: 'Tem sigla?',
      fala: 'A cooperativa tem sigla? Por exemplo: Coopacáfi. Pode falar ou soletrar. Se não tiver, toque em pular.',
    };
    return (
      <main className="tela">
        <Topo aoVoltar={() => setPasso({ tipo: 'nome' })} />
        <p className="rotulo-pequeno">{passo.nome}</p>
        <div className="pergunta" key={p.id}>
          <Falar p={p} dados={{}} aoResponder={(sigla) => {
            const nova: Entidade = {
              id: `local-${slug(sigla || passo.nome)}-${municipio.id}`,
              municipios: [municipio.id],
              nome: passo.nome,
              sigla,
              ...tipoDaEntidade(passo.nome),
              cnpj: '',
              endereco: '',
              local: true,
            };
            salvarEntidade(nova);
            void falar(`Pronto, guardei a ${sigla || 'cooperativa'} aqui no celular.`);
            concluir(nova);
          }} />
        </div>
      </main>
    );
  }

  return (
    <main className="tela">
      <Topo voltarPara="/municipio" />
      <p className="rotulo-pequeno">{municipio.nome}</p>
      <h1 className="pergunta-titulo">Qual é a cooperativa?</h1>
      <BotaoOuvir texto={fala} />
      <div className="pilha-botoes">
        {lista.map((e) => (
          <button key={e.id} type="button" className="cartao-cooperativa" onClick={() => escolher(e)}>
            <strong>{rotuloEntidade(e)}</strong>
            <span>{e.nome && e.sigla ? e.nome : e.nome ? '' : 'nome completo: vou perguntar'}</span>
          </button>
        ))}
        <BotaoGrande tom="claro" icone={<Mais tamanho={36} />} onClick={() => { escuta.cancelar(); setPasso({ tipo: 'nome' }); }}>
          Outra cooperativa
        </BotaoGrande>
      </div>
      <BotaoMicrofone
        estado={escuta.estado}
        volume={escuta.volume}
        rotulo="Ou toque e fale o nome"
        aoTerminar={() => escuta.parar()}
        aoTocar={() => {
          if (escuta.estado === 'ouvindo') { escuta.parar(); return; }
          escuta.iniciar('curto', (t) => {
            if (querOutra(t)) { setPasso({ tipo: 'nome' }); return; }
            const e = entidadePelaFala(t, lista);
            if (e) escolher(e);
            else void falar('Desculpa, não achei essa cooperativa. Toque no nome, ou em outra cooperativa.');
          }, undefined, (t) => querOutra(t) || entidadePelaFala(t, lista) !== null);
        }}
      />
      {escuta.parcial && <p className="transcricao" aria-live="polite">“{escuta.parcial}”</p>}
      {escuta.erro && <p className="erro" role="alert">{escuta.erro}</p>}
    </main>
  );
}
