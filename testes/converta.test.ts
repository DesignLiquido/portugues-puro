import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";
import { Converta } from "../fontes/declaracoes/converta";
import { Chamada } from "../fontes/declaracoes/chamada";

describe('Converta', () => {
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
            ['Converta o número para uma string.', 'número', 'string'],
            ['Converta a string para o número.', 'string', 'número'],
            ['Converta o status ao código de erro desta resposta.', 'status', 'código de erro'],
            ['Converta "42" à contagem.', undefined, 'contagem'],
        ])('"%s"', (frase, origem, alvo) => {
            const [converta] = analisar([frase]);
            expect(converta).toBeInstanceOf(Converta);
            expect(converta.origem.nome).toBe(origem);
            expect(converta.alvo.campo ?? converta.alvo.nome).toBe(alvo);
        });

        it('Exige o alvo', () => {
            expect(() => analisar(['Converta o número.'])).toThrow(/Esperado "para", "ao" ou "à"/);
        });

        it('Uma rotina de mesmo nome guarda o comando como alternativa', () => {
            const declaracoes = analisar([
                'Rotina para que se converta uma cor para um código da cor:',
                '  Escreva "rotina".',
                'Converta o número para uma string.',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[1].alternativa).toBeInstanceOf(Converta);
        });
    });

    describe('Para números', () => {
        it.each([
            ['"42"', '42'],
            ['" -3 "', '-3'],
            ['"2,5"', '2.5'],
            ['"2.5"', '2.5'],
            ['"+7"', '7'],
            ['"$4D2"', '1234'],
            ['"-$ff"', '-255'],
            ['""', '0'],
            ['"   "', '0'],
            ['12', '12'],
        ])('Converta %s para um número: %s', async (origem, esperado) => {
            const saidas = await executar([`Converta ${origem} para um número.`, 'Escreva o número.']);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });

        it('Um texto que não é número é um erro', async () => {
            await executar(['Atribua "12abc" para uma string.', 'Converta a string para um número.']);
            expect(mensagemDeErro()).toMatch(/"string" vale "12abc", que não é um número/);
        });
    });

    describe('Para textos', () => {
        it.each([
            ['42', '42'],
            ['-2.5', '-2.5'],
            ['sim', 'sim'],
            ['não', 'não'],
            ['"já é texto"', 'já é texto'],
        ])('Converta %s para uma string: %s', async (origem, esperado) => {
            const saidas = await executar([`Converta ${origem} para uma string.`, 'Escreva a string junto com "|".']);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([`${esperado}|`]);
        });
    });

    describe('Para sinalizadores', () => {
        it.each([
            ['"s"', 'ativo'], ['"Sim"', 'ativo'], ['"y"', 'ativo'], ['"YES"', 'ativo'],
            ['"não"', 'inativo'], ['"talvez"', 'inativo'], ['""', 'inativo'], ['sim', 'ativo'],
        ])('Converta %s para um sinalizador: %s', async (origem, esperado) => {
            const saidas = await executar([
                `Converta ${origem} para um sinalizador.`,
                'Se o sinalizador estiver ativo, escreva "ativo".',
                'Se o sinalizador estiver inativo, escreva "inativo".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });
    });

    describe('Alvos', () => {
        it('Campos de estruturas e tipos derivados', async () => {
            const saidas = await executar([
                'Uma idade é um número.',
                'Uma pessoa é uma estrutura com uma idade e uma string denominada nome.',
                'Converta "31" para a idade desta pessoa.',
                'Converta 7 para o nome desta pessoa.',
                'Escreva a pessoa.',
                'Converta "18" para uma idade mínima.',
                'Escreva a idade mínima mais 1.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"idade":31,"nome":"7"}', '19']);
        });

        it('Sem tipo declarado, vale o tipo do valor que o alvo já tem', async () => {
            const saidas = await executar([
                'Atribua 0 para um total.',
                'Converta "15" para o total.',
                'Escreva o total mais 1.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['16']);
        });

        it('Uma rotina de mesmo nome tem precedência quando os tipos correspondem', async () => {
            const saidas = await executar([
                'Rotina para que se converta um sinalizador para uma string:',
                '  Se o sinalizador estiver ativo, atribua "SIM" à string; retorne.',
                '  Atribua "NÃO" à string.',
                'Atribua sim para um sinalizador.',
                'Converta o sinalizador para uma string.',
                'Converta 5 para uma segunda string.',
                'Escreva a string junto com " " junto com a segunda string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['SIM 5']);
        });
    });

    describe('Erros', () => {
        it('Conversões que não são da linguagem sugerem uma rotina', async () => {
            await executar([
                'Uma cor é uma estrutura com um número denominado matiz.',
                'Converta a cor para uma string.',
            ]);
            expect(mensagemDeErro()).toMatch(/Não há conversão de "cor" para "string" \(do tipo "string"\)\..*"Rotina para que se converta um X para um Y:"/);
        });

        it('Alvos sem tipo e sem valor', async () => {
            await executar(['Converta 5 para um desconhecido.']);
            expect(mensagemDeErro()).toMatch(/Não há conversão de "5" para "desconhecido"\. /);
        });
    });
});
