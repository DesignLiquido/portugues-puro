import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Substitua } from "../../fontes/declaracoes/substitua";
import { Atribua } from "../../fontes/declaracoes/atribua";
import { Chamada } from "../../fontes/declaracoes/chamada";

describe('Substitua', () => {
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
            ['Substitua "," na string por ";".', 'string'],
            ['Substitua "," por ";" na string.', 'string'],
            ['Substitua em a string "," por ";".', 'string'],
            ['Substitua "," em uma string por ";".', 'string'],
            ['Substitua "," no nome do arquivo usando ";".', 'nome do arquivo'],
            ['Substitua o caractere de espaço com o underline no nome base da fonte.', 'nome base da fonte'],
            ['Substitua o separador antigo pelo separador novo na linha.', 'linha'],
            ['Substitua "a" na palavra pela letra maiúscula.', 'palavra'],
        ])('"%s"', (frase, texto) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(Substitua);
            expect(declaracao.texto.nome).toBe(texto);
        });

        it('O trecho e o novo trecho podem ser referências', () => {
            const [declaracao] = analisar(['Substitua o separador antigo na linha por o separador novo.']);
            expect(declaracao.trecho.nome).toBe('separador antigo');
            expect(declaracao.novo.nome).toBe('separador novo');
            expect(declaracao.texto.nome).toBe('linha');
        });

        it('Sem um texto onde substituir, é uma atribuição, como na biblioteca original', async () => {
            const [, declaracao] = analisar(['Atribua "a" para uma string.', 'Substitua a string por "b".']);
            expect(declaracao).toBeInstanceOf(Atribua);
            const saidas = await executar(['Atribua "a" para uma string.', 'Substitua a string por "b".', 'Escreva a string.']);
            expect(saidas).toEqual(['b']);
        });

        it('Uma rotina do usuário com o mesmo verbo tem precedência', () => {
            const declaracoes = analisar([
                'Rotina para que se substitua uma caixa usando um número:',
                '  Escreva o número.',
                'Substitua a caixa usando 3.',
                'Substitua "a" na string por "b".',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[2]).toBeInstanceOf(Substitua);
        });

        it.each([
            ['Substitua "," na string.', /Esperado "por" e o novo trecho/],
            ['Substitua "," por ";".', /Diga em que texto substituir/],
            ['Substitua "," na string por ";" por ":".', /Esperado "em", "no" ou "na"/],
        ])('"%s"', (frase, mensagem) => {
            expect(() => analisar([frase])).toThrow(mensagem);
        });
    });

    describe('Execução', () => {
        it('Substitui todas as ocorrências, da esquerda para a direita', async () => {
            const saidas = await executar([
                'Atribua "a,b,,c" para uma string.',
                'Substitua "," na string por "; ".',
                'Escreva a string.',
                'Atribua "aaaa" para um texto.',
                'Substitua "aa" no texto por "b".',
                'Escreva o texto.',
                'Atribua "x-y" para um outro texto.',
                'Substitua "-" por "" no outro texto.',
                'Escreva o outro texto.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['a; b; ; c', 'bb', 'xy']);
        });

        it('Procura o trecho sem diferenciar maiúsculas de minúsculas', async () => {
            const saidas = await executar([
                'Atribua "Gato, GATO e gato" para uma frase.',
                'Substitua "gato" na frase por "cão".',
                'Escreva a frase.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['cão, cão e cão']);
        });

        it('Não altera o texto quando o trecho não aparece', async () => {
            const saidas = await executar([
                'Atribua "abc" para uma string.',
                'Substitua "z" na string por "y".',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['abc']);
        });

        it('Usa referências e campos de estruturas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada caminho.',
                'Atribua "c:\\\\pasta\\\\arquivo" para o caminho desta ficha.',
                'Atribua "\\\\" para uma barra invertida.',
                'Atribua "/" para uma barra.',
                'Substitua a barra invertida no caminho desta ficha por a barra.',
                'Escreva o caminho desta ficha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['c:/pasta/arquivo']);
        });

        it('Números são convertidos em texto', async () => {
            const saidas = await executar([
                'Atribua "versão 1" para uma string.',
                'Substitua 1 na string por 2.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['versão 2']);
        });

        it.each([
            ['Atribua 5 para um número.', 'Substitua "5" no número por "6".', '"número" não é um texto, então não é possível substituir trechos nele.'],
            ['Atribua "abc" para uma string.', 'Substitua "" na string por "x".', 'O trecho a substituir não pode ser vazio.'],
        ])('"%s %s"', async (preparo, frase, mensagem) => {
            await executar([preparo, frase]);
            expect(mensagemDeErro()).toBe(mensagem);
        });
    });
});
