"""Gera os modelos .docx (docxtemplater) a partir do pacote original do ofício,
preservando styles/settings/tema e reproduzindo a formatação do documento:
A4, margens 2,5/3,0 cm, Arial; cabeçalho 12 pt negrito; corpo 11 pt justificado.
Uso: python3 -I referencia/gerar_modelos.py referencia/originais/Oficio_n_12-2026_Petrobras.docx public/modelos
"""
import sys, zipfile, os
from xml.sax.saxutils import escape

BASE, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

NS = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')

def rpr(b=False, sz=None, i=False):
    s = '<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
    if b: s += '<w:b/><w:bCs/>'
    if i: s += '<w:i/><w:iCs/>'
    if sz: s += f'<w:sz w:val="{sz}"/><w:szCs w:val="{sz}"/>'
    return s + '</w:rPr>'

def run(text='', b=False, sz=None, br_before=False, i=False):
    inner = '<w:br/>' if br_before else ''
    if text:
        inner += f'<w:t xml:space="preserve">{escape(text)}</w:t>'
    return f'<w:r>{rpr(b, sz, i)}{inner}</w:r>'

def para(runs, jc='both', after=None, before=None, line=None, sz=None, b=False, keep_next=False):
    sp = ''
    if after is not None or before is not None or line is not None:
        sp = '<w:spacing'
        if before is not None: sp += f' w:before="{before}"'
        if after is not None: sp += f' w:after="{after}"'
        if line is not None: sp += f' w:line="{line}" w:lineRule="auto"'
        sp += '/>'
    kn = '<w:keepNext/>' if keep_next else ''
    return f'<w:p><w:pPr>{kn}{sp}<w:jc w:val="{jc}"/>{rpr(b, sz)}</w:pPr>{"".join(runs)}</w:p>'

SECT = ('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
        '<w:pgMar w:top="1417" w:right="1701" w:bottom="1417" w:left="1701" '
        'w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/>'
        '<w:docGrid w:linePitch="360"/></w:sectPr>')

H = 24  # 12 pt (cabeçalho e assinatura, como no original)

def se(campo, paragrafo):
    # Parágrafo condicional (paragraphLoop): some por inteiro quando o campo vem vazio.
    return [para([run('{#' + campo + '}')]), paragrafo, para([run('{/' + campo + '}')])]

def cabecalho():
    # Serve para qualquer cooperativa do PEA Pescarte: o app monta "NOME (SIGLA)" ou só a sigla,
    # e as linhas de CNPJ e endereço somem quando a cooperativa ainda não tem esses dados cadastrados.
    return [
        para([run('OFÍCIO Nº {numero}/{ano}', b=True, sz=H)], jc='right', sz=H, b=True),
        para([run('', sz=H, br_before=True), run('{entidade_cabecalho}', b=True, sz=H)],
             jc='center', sz=H, b=True),
        *se('entidade_cnpj', para([run('CNPJ: {entidade_cnpj}', b=True, sz=H)], jc='center', after=0, sz=H, b=True)),
        *se('entidade_endereco', para([run('{entidade_endereco}', sz=H)], jc='center')),
    ]

def destinatario():
    # "À" + destinatário (negrito, quebras de linha via linebreaks:true) + A/C opcional (normal)
    return para([
        run('À', b=True),
        run('{destinatario}', b=True, br_before=True),
        run('{#ac}'),
        run('A/C: {ac}', br_before=True),
        run('{/ac}'),
    ], jc='left', b=True)  # à esquerda: no Word, linha justificada que termina em quebra manual fica "esticada"

def assunto():
    return para([run('Assunto: {assunto}', b=True)], b=True)

def vocativo():
    return para([run('{vocativo}')])

def abertura(resto):
    return para([run('{entidade_artigo} '), run('{entidade_nome_sigla}', b=True), run(resto)])

def loop(nome):
    # Padrão docxtemplater paragraphLoop: abertura e fechamento em parágrafos próprios (removidos no render);
    # o parágrafo do meio repete para cada item da lista e some por completo se a lista vier vazia.
    return [para([run('{#' + nome + '}')]), para([run('{.}')]), para([run('{/' + nome + '}')])]

def extras():
    # parágrafo repetido para cada item da lista (paragraphLoop:true); some se a lista vier vazia
    return loop('paragrafos_extras')

def fechamento():
    return [
        para([run('Atenciosamente,')], keep_next=True),
        para([run('_______________________________________', sz=H)], jc='center', before=360, keep_next=True, sz=H),
        para([run('{signatario_nome}', sz=H)], jc='center', after=0, line=240, keep_next=True, sz=H),
        # Linha do cargo montada pelo app: "Presidente da Cooperativa … (SIGLA)" ou só "Cooperativa … (SIGLA)"
        para([run('{signatario_linha}', sz=H)],
             jc='center', after=0, line=240, keep_next=True, sz=H),
        para([run('{cidade}, {data_extenso}', sz=H)], jc='center', after=0, line=240, sz=H),
    ]

def body_petrobras():
    return cabecalho() + [destinatario(), assunto(), vocativo(),
        abertura(', por meio de sua representação legal, vem, respeitosamente, solicitar a participação '
                 'presencial da analista responsável pelo acompanhamento do PEA Pescarte, representante da '
                 'Petróleo Brasileiro S.A. – Petrobras, nas reuniões do Grupo de Trabalho (GT).'),
        para([run('A solicitação prevê a participação em {qtd_reunioes_extenso} reuniões anuais, ao longo da {fase} '
                  'do PEA Pescarte, com o propósito de fortalecer o diálogo institucional, promover o acompanhamento '
                  'conjunto das ações desenvolvidas no território, discutir demandas e desafios relacionados à execução '
                  'do Projeto e contribuir para o alinhamento dos encaminhamentos necessários ao seu desenvolvimento no '
                  'município de {municipio_uf}.')]),
        para([run('O PEA Pescarte, executado pela Universidade Estadual do Norte Fluminense Darcy Ribeiro (UENF), por '
                  'meio da Fundação Instituto de Pesquisas Econômicas, Administrativas e Contábeis de Minas Gerais '
                  '(IPEAD), integra o conjunto de medidas de mitigação socioambiental vinculadas ao licenciamento '
                  'ambiental de empreendimentos da Petrobras, sob acompanhamento do Instituto Brasileiro do Meio '
                  'Ambiente e dos Recursos Naturais Renováveis (IBAMA).')]),
        para([run('A participação da representante da Petrobras poderá fortalecer a articulação institucional e o '
                  'diálogo sobre demandas e encaminhamentos relacionados ao desenvolvimento do PEA Pescarte em {municipio}.')]),
        *extras(),
        para([run('Diante do exposto, solicita-se a apreciação da presente proposta e a viabilização da participação '
                  'presencial da analista responsável pelo acompanhamento do Projeto, representando a Petrobras, nas '
                  '{qtd_reunioes_extenso} reuniões anuais do Grupo de Trabalho, durante a {fase} do PEA Pescarte.')]),
    ] + fechamento()

def body_contadora():
    return cabecalho() + [destinatario(), assunto(), vocativo(),
        abertura(', por meio de sua representação legal, vem, respeitosamente, solicitar a participação presencial '
                 'de representante da empresa {destinatario_empresa} nas Assembleias Gerais Ordinárias '
                 '{entidade_prep} {entidade_tipo}, durante a {fase} do Projeto de Educação Ambiental dos Trabalhadores '
                 'e das Comunidades (PEA Pescarte).'),
        para([run('A solicitação tem como objetivo assegurar o acompanhamento contábil presencial, com a prestação de '
                  'esclarecimentos e orientações aos cooperados sobre aspectos contábeis, fiscais e administrativos, '
                  'contribuindo para a transparência e a adequada compreensão das informações relacionadas à gestão '
                  '{entidade_prep} {entidade_tipo}.')]),
        para([run('Considera-se que a participação da empresa nesses espaços contribuirá para o fortalecimento da gestão '
                  'institucional, a qualificação dos processos decisórios e o cumprimento das obrigações legais e '
                  'contábeis {entidade_prep} {entidade_curta}.')]),
        *extras(),
        para([run('Diante do exposto, solicita-se a apreciação da presente proposta e a viabilização da participação '
                  'presencial de representante da empresa nas Assembleias Gerais Ordinárias {entidade_prep} '
                  '{entidade_curta}, ao longo da {fase} do PEA Pescarte.')]),
    ] + fechamento()

def body_livre():
    return cabecalho() + [destinatario(), assunto(), vocativo(),
    ] + loop('paragrafos') + fechamento()

def doc_xml(paras):
    return ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<w:document {NS}><w:body>{"".join(paras)}{SECT}</w:body></w:document>')

def write(name, paras, title):
    zin = zipfile.ZipFile(BASE)
    out = os.path.join(OUT, name)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == 'word/document.xml':
                data = doc_xml(paras).encode('utf-8')
            elif item.filename == 'docProps/core.xml':
                s = data.decode('utf-8')
                import re
                s = re.sub(r'<dc:title>.*?</dc:title>', '', s)
                s = re.sub(r'<dc:creator>.*?</dc:creator>', '<dc:creator>Ofício Falado</dc:creator>', s)
                s = re.sub(r'<cp:lastModifiedBy>.*?</cp:lastModifiedBy>', '<cp:lastModifiedBy>Ofício Falado</cp:lastModifiedBy>', s)
                s = s.replace('</cp:coreProperties>', f'<dc:title>{escape(title)}</dc:title></cp:coreProperties>')
                data = s.encode('utf-8')
            z.writestr(item, data)
    print('ok', out)

write('oficio_petrobras_gt.docx', body_petrobras(), 'Modelo – Ofício à Petrobras (reuniões do GT)')
write('oficio_contadora_ago.docx', body_contadora(), 'Modelo – Ofício à contabilidade (Assembleias Gerais)')
write('oficio_livre.docx', body_livre(), 'Modelo – Ofício livre')
