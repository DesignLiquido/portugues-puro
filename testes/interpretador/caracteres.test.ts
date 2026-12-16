import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { caracteresNomeados } from "../../fontes/interpretador/caracteres-nomeados";

describe('Caracteres com nome', () => {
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

    it('A tabela segue a biblioteca original, em Windows-1252', () => {
        expect(caracteresNomeados['quebra de linha']).toBe('\n');
        expect(caracteresNomeados['retorno de carro']).toBe('\r');
        expect(caracteresNomeados['tabulação horizontal']).toBe('\t');
        expect(caracteresNomeados['caractere null']).toBe('\u0000');
        expect(caracteresNomeados['caractere de espaço']).toBe(' ');
        expect(caracteresNomeados['aspas duplas']).toBe('"');
        expect(caracteresNomeados['barra invertida']).toBe('\\');
        expect(caracteresNomeados['espaço rígido']).toBe('\u00a0');
        expect(caracteresNomeados['vírgula']).toBe(',');
    });

    it.each([
        ['a quebra de linha', '\n'],
        ['o retorno de carro', '\r'],
        ['a tabulação horizontal', '\t'],
        ['o caractere de espaço', ' '],
        ['as aspas duplas', '"'],
        ['a barra invertida', '\\'],
        ['a vírgula', ','],
        ['o ponto final', '.'],
        ['o & comercial', '&'],
        ['o ponto&vírgula', ';'],
        ["o 'A' maiúsculo", 'A'],
        ["o 'a' minúsculo", 'a'],
        ['o Ñ maiúsculo', 'Ñ'],
    ])('"%s" pode ser usado em expressões', async (nome, caractere) => {
        const saidas = await executar([`Escreva "[" junto com ${nome} junto com "]".`]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual([`[${caractere}]`]);
    });

    it('Funciona em condições e em comandos sobre textos', async () => {
        const saidas = await executar([
            'Atribua "a,b" junto com a quebra de linha para uma linha.',
            'Se a linha termina com a quebra de linha, escreva "termina".',
            'Remova alguma quebra de linha final desde a linha.',
            'Escreva "[" junto com a linha junto com "]".',
            'Substitua a vírgula na linha por o caractere de espaço.',
            'Escreva "[" junto com a linha junto com "]".',
            'Atribua "texto" junto com o retorno de carro para uma resposta.',
            'Remova algum retorno de carro final desde a resposta.',
            'Escreva "[" junto com a resposta junto com "]".',
            'Atribua "c:\\" para um endereço completo.',
            'Se o endereço completo termina com a barra invertida, escreva "barra".',
            'Atribua "x" para um caractere.',
            'Se o caractere não for a vírgula, escreva "não é vírgula".',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['termina', '[a,b]', '[a b]', '[texto]', 'barra', 'não é vírgula']);
    });

    it('Nomes definidos pelo programa têm precedência', async () => {
        const saidas = await executar([
            'Atribua "x" para uma vírgula.',
            'Escreva a vírgula.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['x']);
    });

    it('Com artigo indefinido, em uma rotina, o nome é um conceito novo da rotina', async () => {
        const saidas = await executar([
            'Rotina para que se teste:',
            '  Atribua "x" para uma vírgula.',
            '  Escreva a vírgula.',
            'Teste.',
            'Escreva a vírgula.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['x', ',']);
    });

    it('Nomes cujo tipo não é caractere continuam sendo do seu tipo', async () => {
        const saidas = await executar([
            'Adicione 1 ao número zero.',
            'Escreva o número zero.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['1']);
    });

    it('Rotinas enxergam os caracteres com nome', async () => {
        const saidas = await executar([
            'Rotina para que se cerque uma string:',
            '  Atribua as aspas duplas junto com a string junto com as aspas duplas para a string.',
            'Atribua "a" para um texto.',
            'Cerque o texto.',
            'Escreva o texto.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['"a"']);
    });
});
