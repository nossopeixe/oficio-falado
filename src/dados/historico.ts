import type { EstadoFluxo } from '../fluxo/motor';
import { apagar, gravar, ler } from './armazenamento';

export interface ItemHistorico {
  id: string;
  quando: string;
  entidadeId: string;
  modeloId: string;
  titulo?: string;
  destinatario?: string;
  cooperativa?: string;
  municipio?: string;
  numero: string;
  ano: string;
  assunto: string;
  estado: EstadoFluxo; // respostas, para gerar de novo
}

const MAX = 100;

export const listarHistorico = () => ler<ItemHistorico[]>('historico', []);

export function guardarNoHistorico(item: ItemHistorico): void {
  const lista = listarHistorico().filter((i) => i.id !== item.id);
  gravar('historico', [item, ...lista].slice(0, MAX));
}

export function apagarDoHistorico(id: string): void {
  gravar('historico', listarHistorico().filter((i) => i.id !== id));
}

export function apagarHistorico(): void {
  apagar('historico');
}

// Rascunho em andamento (o Android costuma fechar a aba; ao voltar, oferecemos continuar).
export const lerRascunho = () => ler<EstadoFluxo | null>('rascunho', null);
export const gravarRascunho = (e: EstadoFluxo) => gravar('rascunho', e);
export const apagarRascunho = () => apagar('rascunho');
