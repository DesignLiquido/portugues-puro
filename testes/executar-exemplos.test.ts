import { agruparMensagem, analisarPrograma } from "../fontes/ferramentas/executar-exemplos";
import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";

describe('Avaliação sintática com recuperação', () => {
    const analisar = (linhas: string[]) => {
        const avaliador = new AvaliadorSintatico();
        const declaracoes = avaliador.analisarComRecuperacao(new Lexador().mapear(linhas).simbolos);
        return { declaracoes, erros: avaliador.erros };
    };

    it('Descarta a declaração com falha e segue na próxima linha sem indentação', () => {
        const { declaracoes, erros } = analisar([
            'Rotina para que se cumprimente alguém:',
            '  Escreva "olá".',
            '  Faça algo desconhecido.',
            '  Escreva "fim".',
            'Escreva "a".',
            'Xyz abc.',
            'Escreva "b".',
        ]);
        expect(declaracoes).toHaveLength(2);
        expect(erros.map(erro => erro.simbolo?.linha)).toEqual([3, 6]);
    });

    it('Registra um cabeçalho inválido uma só vez e continua', () => {
        const { declaracoes, erros } = analisar([
            'Rotina para que se some um número e um número:',
            '  Escreva "x".',
            'Escreva "a".',
        ]);
        expect(erros).toHaveLength(1);
        expect(erros[0].message).toContain('dois parâmetros');
        expect(declaracoes).toHaveLength(1);
    });

    it('Sem recuperação, a primeira falha continua interrompendo a análise', () => {
        const avaliador = new AvaliadorSintatico();
        expect(() => avaliador.analisar(new Lexador().mapear(['Xyz abc.', 'Escreva "b".']).simbolos)).toThrow();
    });
});

describe('Executor dos exemplos', () => {
    it('Atribui as falhas ao arquivo e à linha de origem', async () => {
        const relatorio = await analisarPrograma([
            { nome: 'tipos', texto: 'Um ponto é uma estrutura com\r\n  um número denominado x.' },
            { nome: 'programa', texto: 'Escreva "a".\r\nXyz abc.\r\nEscreva "b".' },
        ]);
        expect(relatorio.declaracoes).toBe(3);
        expect(relatorio.falhas).toEqual([
            expect.objectContaining({ etapa: 'avaliador', arquivo: 'programa', linha: 2, trecho: 'Xyz abc.' }),
        ]);
    });

    it('Executa a rotina "execute o programa"', async () => {
        const certo = await analisarPrograma([{ nome: 'p', texto: 'Rotina para que se execute o programa:\n  Escreva "oi".' }], true);
        expect(certo.execucao).toBe('ok');

        const comErro = await analisarPrograma([{ nome: 'p', texto: 'Rotina para que se execute o programa:\n  Atribua 1 para um número.\n  Divida o número por 0.' }], true);
        expect(comErro.execucao).toEqual(expect.objectContaining({ etapa: 'execução', mensagem: 'Divisão por zero.' }));
    });

    it('Executa também os programas com falhas de leitura, sem as declarações que falharam', async () => {
        const relatorio = await analisarPrograma([{ nome: 'p', texto: 'Xyz abc.\nRotina para que se execute o programa:\n  Escreva "oi".' }], true);
        expect(relatorio.falhas).toHaveLength(1);
        expect(relatorio.execucao).toBe('ok');
    });

    it('Agrupa mensagens que diferem só por citações longas e números', () => {
        expect(agruparMensagem('Declaração não reconhecida iniciada por "Processe": nenhuma rotina corresponde a "Processe x y".'))
            .toBe('Declaração não reconhecida iniciada por "Processe": nenhuma rotina corresponde a "…".');
        expect(agruparMensagem('A variável global "letra maiúscula" já foi declarada na linha 12.'))
            .toBe('A variável global "…" já foi declarada na linha N.');
    });
});
