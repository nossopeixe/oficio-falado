import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../app/contexto';
import { apagarRascunho, guardarNoHistorico } from '../dados/historico';
import { baixar, compartilhar, nomeArquivo } from '../documento/arquivos';
import { docxParaPdf } from '../documento/pdf';
import { baixarModelo, MIME_DOCX, preencher } from '../documento/preencherDocx';
import { falar } from '../voz/falar';
import { Assinatura, Documento, DocumentoPdf, Enviar, Mais } from '../ui/Icones';
import { BotaoGrande, BotaoOuvir, Carregando, Topo, useFalaAoAbrir } from '../ui/componentes';
import { ultimoDocx } from './Revisao';
import { TEXTO_ASSINAR_CURTO } from './textos';

export default function Pronto() {
  const { estado, modelo, dados, encerrar } = useApp();
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const fala = 'Prontinho! O ofício está feito e ficou guardado aqui no celular. Agora escolha como quer salvar. O número do ofício ficou com X X, para você preencher à mão.';
  useFalaAoAbrir(fala);

  // O ofício fica salvo em "Ofícios guardados" assim que fica pronto (dá para baixar de novo depois).
  useEffect(() => {
    if (!estado || !modelo || !dados) return;
    guardarNoHistorico({
      id: estado.iniciadoEm, quando: new Date().toISOString(), entidadeId: estado.entidadeId ?? '', modeloId: modelo.id,
      cooperativa: String(dados.entidade_curta), municipio: String(dados.municipio),
      titulo: modelo.titulo, destinatario: String(dados.destinatario ?? '').split('\n')[0],
      numero: String(dados.numero), ano: String(dados.ano), assunto: String(dados.assunto ?? ''), estado,
    });
    apagarRascunho();
  }, [estado, modelo, dados]);

  if (!estado || !modelo || !dados) return <Navigate to="/" replace />;

  const meta = { titulo: String(dados.assunto ?? modelo.titulo), autor: String(dados.entidade_curta) };
  const nome = nomeArquivo({ data: String(dados.data_iso), sigla: String(dados.entidade_curta), modeloId: modelo.id, destinatario: String(dados.destinatario ?? '') });

  const obterDocx = async () => {
    if (ultimoDocx.bytes && ultimoDocx.chave === JSON.stringify(dados)) return ultimoDocx.bytes;
    return preencher(await baixarModelo(modelo.arquivo), dados, meta);
  };

  const acao = async (tipo: 'word' | 'pdf' | 'whatsapp') => {
    setOcupado(tipo === 'word' ? 'Preparando o arquivo Word…' : 'Preparando o PDF…');
    setFeito(null);
    try {
      const docx = await obterDocx();
      let msg: string;
      if (tipo === 'word') {
        baixar(new Blob([docx as BlobPart], { type: MIME_DOCX }), `${nome}.docx`);
        msg = 'Pronto! O arquivo Word está na pasta Downloads do celular.';
      } else {
        const pdf = await docxParaPdf(docx, meta);
        if (tipo === 'pdf') {
          baixar(pdf, `${nome}.pdf`);
          msg = 'Pronto! O PDF está na pasta Downloads. Agora é só imprimir e assinar.';
        } else {
          const r = await compartilhar(pdf, `${nome}.pdf`, meta.titulo);
          msg = r === 'compartilhado' ? 'Ofício enviado!'
            : r === 'baixado' ? 'Este celular não abriu o WhatsApp direto. O PDF ficou na pasta Downloads: abra o WhatsApp, toque no clipe e escolha o arquivo.'
            : 'Tudo bem, o envio foi cancelado.';
        }
      }
      setFeito(msg);
      void falar(msg);
    } catch (e) {
      setFeito(`Não deu certo: ${(e as Error).message}`);
      void falar('Ih, não deu certo. Vamos tentar de novo?');
    } finally {
      setOcupado(null);
    }
  };

  return (
    <main className="tela tela-pronto">
      <Topo voltarPara="/revisao" />
      <h1 className="pergunta-titulo">Prontinho! Ofício para {String(dados.destinatario ?? '').split('\n')[0] || modelo.titulo}</h1>
      <BotaoOuvir texto={fala} />
      <p className="nota centro">O número do ofício sai como <strong>XX</strong> para preencher à mão.</p>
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
      <Link to="/guardados" className="botao botao-link">Ver ofícios guardados</Link>
    </main>
  );
}
