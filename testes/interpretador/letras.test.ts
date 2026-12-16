import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { AltereLetras } from "../../fontes/declaracoes/altere-letras";
import { Chamada } from "../../fontes/declaracoes/chamada";

describe('Maiúsculas e minúsculas', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;
    let interpretador: Interpretador;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
        interpretador = new Interpretador();
    });

    function analisar(linhas: string[]): any[] {
        const resultadoLexador = lexador.mapear(linhas);
        expect(resultadoLexador.erros).toHaveLength(0);
        return avaliadorSintatico.analisar(resultadoLexador.simbolos);
    }

    async function executar(linhas: string[]): Promise<string[]> {
        const saidas: string[] = [];
        interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
        await interpretador.interpretar(analisar(linhas));
        return saidas;
    }

    function mensagemDeErro(): string {
        expect(interpretador.erros.length).toBeGreaterThan(0);
        return interpretador.erros[0].erroInterno.message;
    }

    describe('Análise', () => {
        it.each([
            ['Uppercase a string.', 'maiúsculas', false, 'string'],
            ['Lowercase o nome do arquivo.', 'minúsculas', false, 'nome do arquivo'],
            ['Capitalize a string.', 'maiúsculas', true, 'string'],
            ['Mude a string para maiúsculas.', 'maiúsculas', false, 'string'],
            ['Altere a string para letras minúsculas.', 'minúsculas', false, 'string'],
            ['Modifique o título para maiúsculas.', 'maiúsculas', false, 'título'],
            ['Coloque a string em maiúsculas.', 'maiúsculas', false, 'string'],
            ['Deixe a string em letras minúsculas.', 'minúsculas', false, 'string'],
            ['Ponha a primeira letra da string em maiúsculas.', 'maiúsculas', true, 'string'],
            ['Mude a primeira letra desta string para letras maiúsculas.', 'maiúsculas', true, 'string'],
            ['Deixe a primeira letra de uma string em minúsculas.', 'minúsculas', true, 'string'],
        ])('"%s"', (frase, caixa, apenasPrimeiraLetra, alvo) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(AltereLetras);
            expect(declaracao.caixa).toBe(caixa);
            expect(declaracao.apenasPrimeiraLetra).toBe(apenasPrimeiraLetra);
            expect(declaracao.alvo.nome).toBe(alvo);
        });

        it('Campos são aceitos como alvo', () => {
            const [declaracao] = analisar(['Uppercase o título desta tarefa.']);
            expect(declaracao.alvo.campo).toBe('título');
        });

        it('Uma rotina do usuário com o mesmo verbo tem precedência', () => {
            const declaracoes = analisar([
                'Rotina para que se mude uma caixa para uma posição:',
                '  Escreva "mudou".',
                'Mude a caixa para a posição.',
                'Mude a string para maiúsculas.',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[2]).toBeInstanceOf(AltereLetras);
        });

        it.each([
            ['Mude a string para a posição.', /nenhuma rotina corresponde/],
            ['Uppercase.', /Esperado o texto a converter após "Uppercase"/],
            ['Coloque a string para maiúsculas.', /Esperado "em" após o texto/],
            ['Mude a primeira letra para maiúsculas.', /Esperado de que texto é a primeira letra/],
        ])('"%s"', (frase, mensagem) => {
            expect(() => analisar([frase])).toThrow(mensagem);
        });
    });

    describe('Execução', () => {
        it('Converte todas as letras, inclusive as acentuadas', async () => {
            const saidas = await executar([
                'Atribua "Ação Rápida 1" para uma string.',
                'Uppercase a string.',
                'Escreva a string.',
                'Lowercase a string.',
                'Escreva a string.',
                'Mude a string para maiúsculas.',
                'Escreva a string.',
                'Deixe a string em letras minúsculas.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['AÇÃO RÁPIDA 1', 'ação rápida 1', 'AÇÃO RÁPIDA 1', 'ação rápida 1']);
        });

        it('Capitalize converte apenas a primeira letra, pulando espaços do início', async () => {
            const saidas = await executar([
                'Atribua "  élan vital" para uma string.',
                'Capitalize a string.',
                'Escreva a string.',
                'Atribua "abc DEF" para um texto.',
                'Ponha a primeira letra do texto em maiúsculas.',
                'Escreva o texto.',
                'Deixe a primeira letra deste texto em minúsculas.',
                'Escreva o texto.',
                'Atribua "   " para um vazio.',
                'Capitalize o vazio.',
                'Escreva "[" junto com o vazio junto com "]".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['  Élan vital', 'Abc DEF', 'abc DEF', '[   ]']);
        });

        it('Altera campos de estruturas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada título.',
                'Atribua "relatório" para o título desta ficha.',
                'Uppercase o título desta ficha.',
                'Escreva o título desta ficha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['RELATÓRIO']);
        });

        it('Altera o texto recebido por uma rotina', async () => {
            const saidas = await executar([
                'Rotina para que se grite uma string:',
                '  Uppercase a string.',
                'Atribua "olá" para uma saudação.',
                'Grite a saudação.',
                'Escreva a saudação.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['OLÁ']);
        });

        it('Exige um texto', async () => {
            await executar(['Atribua 5 para um número.', 'Uppercase o número.']);
            expect(mensagemDeErro()).toBe('"número" não é um texto, então não é possível converter suas letras para maiúsculas.');
        });
    });
});
