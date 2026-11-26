import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { apagarRascunho, guardarNoHistorico } from '../dados/historico';
import { registrarEmissao } from '../dados/numeracao';
import { baixar, compartilhar, nomeArquivo } from '../documento/arquivos';
import { docxParaPdf } from '../documento/pdf';
import { baixarModelo, MIME_DOCX, preencher } from '../documento/preencherDocx';
import { falar } from '../voz/falar';
import { Assinatura, Documento, DocumentoPdf, Enviar, Mais } from '../ui/Icones';
import { BotaoGrande, BotaoOuvir, Carregando, Topo, useFalaAoAbrir } from '../ui/componentes';
import { ultimoDocx } from './Revisao';
import { TEXTO_ASSINAR_CURTO } from './textos';

export default function Pronto() {
  const { estado, modelo, dados, entidade, encerrar } = useApp();
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const registrado = useRef(false);
  const fala = dados ? `Pronto! O ofício número ${dados.numero} está feito. Escolha como guardar.` : null;
  useFalaAoAbrir(fala);

  if (!estado || !modelo || !dados) return <Navigate to="/" replace />;

  const meta = { titulo: String(dados.assunto ?? modelo.titulo), autor: entidade.sigla };
  const nome = nomeArquivo({ numero: String(dados.numero), ano: String(dados.ano), sigla: entidade.sigla, modeloId: modelo.id, destinatario: String(dados.destinatario ?? '') });

  const obterDocx = async () => {
    if (ultimoDocx.bytes && ultimoDocx.chave === JSON.stringify(dados)) return ultimoDocx.bytes;
    return preencher(await baixarModelo(modelo.arquivo), dados, meta);
  };

  const registrar = () => {
    if (registrado.current) return;
    registrado.current = true;
    registrarEmissao(entidade, Number(dados.ano), Number(dados.numero));
    guardarNoHistorico({
      id: estado.iniciadoEm, quando: new Date().toISOString(), entidadeId: entidade.id, modeloId: modelo.id,
      numero: String(dados.numero), ano: String(dados.ano), assunto: String(dados.assunto ?? ''), estado,
    });
    apagarRascunho();
  };

  const acao = async (tipo: 'word' | 'pdf' | 'whatsapp') => {
    setOcupado(tipo === 'word' ? 'Preparando o arquivo Word…' : 'Preparando o PDF…');
    setFeito(null);
    try {
      const docx = await obterDocx();
      if (tipo === 'word') {
        baixar(new Blob([docx as BlobPart], { type: MIME_DOCX }), `${nome}.docx`);
        registrar();
        setFeito('O arquivo Word foi guardado no celular, na pasta Downloads.');
        void falar('Pronto. O arquivo Word foi guardado no celular, na pasta Downloads.');
      } else {
        const pdf = await docxParaPdf(docx, meta);
        if (tipo === 'pdf') {
          baixar(pdf, `${nome}.pdf`);
          registrar();
          setFeito('O PDF foi guardado no celular, na pasta Downloads. Agora é só imprimir e assinar.');
          void falar('Pronto. O PDF foi guardado no celular, na pasta Downloads. Agora é só imprimir e assinar.');
        } else {
          const r = await compartilhar(pdf, `${nome}.pdf`, meta.titulo);
          if (r !== 'cancelado') registrar();
          const msg = r === 'compartilhado' ? 'Ofício enviado.'
            : r === 'baixado' ? 'Este celular não abriu o WhatsApp direto. O PDF foi guardado na pasta Downloads: abra o WhatsApp, toque no clipe e escolha o arquivo.'
            : 'Envio cancelado.';
          setFeito(msg);
          void falar(msg);
        }
      }
    } catch (e) {
      setFeito(`Não deu certo: ${(e as Error).message}`);
      void falar('Não deu certo. Tente de novo.');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <main className="tela tela-pronto">
      <Topo voltarPara="/revisao" />
      <h1 className="pergunta-titulo">Pronto! Ofício nº {String(dados.numero)}/{String(dados.ano)}</h1>
      {fala && <BotaoOuvir texto={fala} />}
      {ocupado ? <Carregando texto={ocupado} /> : (
        <div className="pilha-botoes">
          <BotaoGrande icone={<Documento tamanho={44} />} sub="para mexer depois" onClick={() => void acao('word')}>Guardar em Word</BotaoGrande>
          <BotaoGrande icone={<DocumentoPdf tamanho={44} />} sub="para imprimir e assinar" onClick={() => void acao('pdf')}>Guardar em PDF</BotaoGrande>
          <BotaoGrande tom="sim" icone={<Enviar tamanho={40} />} sub="manda o PDF" onClick={() => void acao('whatsapp')}>Mandar pelo WhatsApp</BotaoGrande>
        </div>
      )}
      {feito && <p className="sucesso" role="status">{feito}</p>}

      <section className="cartao-assinar">
        <h2><Assinatura tamanho={36} /> Como assinar</h2>
        <p>{TEXTO_ASSINAR_CURTO}</p>
        <div className="linha-acoes">
          <BotaoOuvir texto={TEXTO_ASSINAR_CURTO} compacto rotulo="Ouvir" />
          <Link to="/assinar" className="botao botao-link">Saber mais</Link>
        </div>
      </section>

      <BotaoGrande tom="claro" icone={<Mais tamanho={36} />} onClick={() => { encerrar(); nav('/escolher'); }}>Fazer outro ofício</BotaoGrande>
    </main>
  );
}
