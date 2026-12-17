import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Permute } from "../../fontes/declaracoes/permute";
import { Chamada } from "../../fontes/declaracoes/chamada";

describe('Permute', () => {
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

    const fracao = [
        'Uma fração é uma estrutura com um numerador e um denominador.',
        'Um numerador é um número.',
        'Um denominador é um número.',
        'Atribua 1 para o numerador desta fração.',
        'Atribua 4 para o denominador desta fração.',
    ];

    const vertices = [
        'Um vértice é uma lista com um número denominado x.',
        'Atribua 1 para o x deste vértice.',
        'Acrescente o vértice aos vértices.',
        'Crie o vértice.',
        'Atribua 2 para o x deste vértice.',
        'Acrescente o vértice aos outros vértices.',
        'Crie o vértice.',
        'Atribua 3 para o x deste vértice.',
        'Acrescente o vértice aos outros vértices.',
    ];

    describe('Análise', () => {
        it('Permute <referência> com <referência>', () => {
            const [permute] = analisar(['Permute a largura desta página com a altura desta página.']);
            expect(permute).toBeInstanceOf(Permute);
            expect(permute.primeiro.campo).toBe('largura');
            expect(permute.segundo.campo).toBe('altura');
        });

        it('Exige "com"', () => {
            expect(() => analisar(['Permute o número e o segundo número.'])).toThrow(/Esperado "com"/);
        });

        it('Uma rotina de mesmo nome guarda o comando como alternativa', () => {
            const declaracoes = analisar([
                'Rotina para que se permute uma cor com uma segunda cor:',
                '  Escreva "rotina".',
                'Permute o número com o segundo número.',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[1].alternativa).toBeInstanceOf(Permute);
        });
    });

    describe('Execução', () => {
        it('Troca dois campos da mesma estrutura', async () => {
            const saidas = await executar([
                ...fracao,
                'Permute o numerador desta fração com o denominador desta fração.',
                'Escreva a fração.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"numerador":4,"denominador":1}']);
        });

        it('Troca conceitos, campos de estruturas diferentes e estruturas inteiras', async () => {
            const saidas = await executar([
                ...fracao,
                'Atribua 10 para um número.',
                'Atribua 20 para um segundo número.',
                'Permute o número com o segundo número.',
                'Escreva o número.',
                'Escreva o segundo número.',
                'Permute o numerador desta fração com o número.',
                'Escreva o numerador desta fração.',
                'Escreva o número.',
                'Atribua 7 para o numerador desta segunda fração.',
                'Permute a fração com a segunda fração.',
                'Escreva a fração.',
                'Escreva a segunda fração.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '20', '10', '20', '1',
                '{"numerador":7,"denominador":0}',
                '{"numerador":20,"denominador":4}',
            ]);
        });

        it('Dentro de uma rotina, permuta os conceitos de quem chamou', async () => {
            const saidas = await executar([
                'Rotina para que se ordene um número e um segundo número:',
                '  Se o número for maior do que o segundo número, permute o número com o segundo número.',
                'Atribua 9 para um mínimo.',
                'Atribua 3 para um máximo.',
                'Ordene o mínimo e o máximo.',
                'Escreva o mínimo.',
                'Escreva o máximo.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['3', '9']);
        });

        it('Listas trocam os seus itens, que passam a pertencer à outra lista', async () => {
            const saidas = await executar([
                ...vertices,
                'Atribua os vértices para uns vértices guardados.',
                'Permute os vértices com os outros vértices.',
                'Escreva os vértices.',
                'Escreva os outros vértices.',
                'Escreva os vértices guardados.', // A mesma lista, agora com os outros itens.
                'Remova o vértice desde os vértices.',
                'Escreva os vértices.',
                'Permute os vértices com os vértices.',
                'Escreva os vértices.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"x":2},{"x":3}]', '[{"x":1}]', '[{"x":2},{"x":3}]',
                '[{"x":2}]', '[{"x":2}]',
            ]);
        });

        it('Itens de lista trocam de referência, sem sair das listas', async () => {
            const saidas = await executar([
                ...vertices,
                'Atribua o primeiro vértice destes vértices para um vértice esquerdo.',
                'Permute o vértice esquerdo com o vértice.',
                'Escreva o x deste vértice esquerdo.',
                'Escreva o x deste vértice.',
                'Escreva os vértices.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['3', '1', '[{"x":1}]']);
        });
    });

    describe('Erros', () => {
        it('Os tipos precisam aceitar o valor do outro lado', async () => {
            await executar(['Atribua 1 para um número.', 'Atribua "a" para um texto.', 'Permute o número com o texto.']);
            expect(mensagemDeErro()).toBe(
                'Não é possível permutar "número" com "texto": "número" é do tipo "número" e não aceita o valor de "texto".'
            );
        });

        it('Listas só são permutadas com listas de itens do mesmo tipo', async () => {
            await executar([...vertices, 'Uma aresta é uma lista.', 'Permute os vértices com as arestas.']);
            expect(mensagemDeErro()).toMatch(/precisam ser listas de itens do mesmo tipo/);
        });

        it('Os campos que encadeiam uma lista não podem ser permutados', async () => {
            await executar([...vertices, 'Permute o primeiro vértice destes vértices com o último vértice destes vértices.']);
            expect(mensagemDeErro()).toMatch(/"primeiro vértice" encadeia uma lista e não pode ser permutado diretamente/);
        });
    });
});
