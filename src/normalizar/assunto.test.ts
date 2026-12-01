import { describe, expect, it } from 'vitest';
import { assunto } from './assunto';
import { orgao } from './nomes';

describe('assunto falado → linha "Assunto:"', () => {
  it.each([
    ['pedir gelo para a cooperativa', 'Solicitação de gelo para a cooperativa.'],
    ['a gente quer pedir a reforma da rampa do cais, terminei', 'Solicitação da reforma da rampa do cais.'],
    ['é pra pedir uma reunião com a prefeitura', 'Solicitação de reunião com a prefeitura.'],
    ['o assunto é marcar uma visita técnica', 'Solicitação de agendamento de visita técnica.'],
    ['convidar o prefeito para a inauguração da fábrica', 'Convite ao prefeito para a inauguração da fábrica.'],
    ['convite para a feira do pescado', 'Convite para a feira do pescado.'],
    ['agradecer o apoio na festa de São Pedro', 'Agradecimento pelo apoio na festa de São Pedro.'],
    ['agradecer a prefeitura pelo apoio', 'Agradecimento à prefeitura pelo apoio.'],
    ['reclamar da falta de gelo no entreposto', 'Reclamação sobre a falta de gelo no entreposto.'],
    ['informar que o barco da cooperativa quebrou', 'Comunicação de que o barco da cooperativa quebrou.'],
    ['avisar sobre a mudança da diretoria', 'Comunicação sobre a mudança da diretoria.'],
    ['encaminhar a lista dos cooperados', 'Encaminhamento da lista dos cooperados.'],
    ['liberação do espaço da praça', 'Solicitação de liberação do espaço da praça.'],
    ['doação de redes de pesca', 'Solicitação de doação de redes de pesca.'],
    ['outro assunto, pedir apoio da petro brás para a feira', 'Solicitação de apoio da Petrobras para a feira.'],
    ['reunião com a secretaria de pesca', 'Reunião com a secretaria de pesca.'],
  ])('%s', (fala, esperado) => expect(assunto(fala)).toBe(esperado));

  it('nada aproveitável → null', () => {
    expect(assunto('é')).toBeNull();
    expect(assunto('terminei')).toBeNull();
  });

  it('"Petrobras" como destinatário vira o nome oficial', () => {
    expect(orgao('a petrobras')).toBe('Petróleo Brasileiro S.A. – PETROBRAS');
    expect(orgao('petro brás')).toBe('Petróleo Brasileiro S.A. – PETROBRAS');
    expect(orgao('gerência da petrobras em macaé')).toBe('Gerência da Petrobras em Macaé');
  });
});
