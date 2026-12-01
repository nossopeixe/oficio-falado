import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Abertura from '../telas/Abertura';
import EscolherOficio from '../telas/EscolherOficio';
import Guardados from '../telas/Guardados';
import Municipio from '../telas/Municipio';
import Cooperativa from '../telas/Cooperativa';
import { ComoAssinar, Privacidade } from '../telas/Informativas';
import Pergunta from '../telas/Pergunta';
import Pronto from '../telas/Pronto';
import Revisao from '../telas/Revisao';
import { Aviso, Carregando } from '../ui/componentes';
import { ProvedorApp } from './contexto';

const Tecnico = lazy(() => import('../telas/Tecnico'));

export default function App() {
  return (
    <ProvedorApp
      carregando={<main className="tela"><Carregando texto="Abrindo…" /></main>}
      falha={(m) => <main className="tela"><Aviso><strong>Não consegui abrir o aplicativo.</strong> {m} Confira a internet e abra de novo.</Aviso></main>}
    >
      <HashRouter>
        <Suspense fallback={<main className="tela"><Carregando texto="Abrindo…" /></main>}>
          <Routes>
            <Route path="/" element={<Abertura />} />
            <Route path="/municipio" element={<Municipio />} />
            <Route path="/cooperativa" element={<Cooperativa />} />
            <Route path="/escolher" element={<EscolherOficio />} />
            <Route path="/pergunta" element={<Pergunta />} />
            <Route path="/revisao" element={<Revisao />} />
            <Route path="/pronto" element={<Pronto />} />
            <Route path="/guardados" element={<Guardados />} />
            <Route path="/assinar" element={<ComoAssinar />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/tecnico" element={<Tecnico />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </ProvedorApp>
  );
}
