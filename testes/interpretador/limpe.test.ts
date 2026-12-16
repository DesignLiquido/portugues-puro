import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Limpe } from "../../fontes/declaracoes/limpe";
import { Chamada } from "../../fontes/declaracoes/chamada";

describe('Limpe', () => {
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

    const tipos = [
        'Uma caixa é uma estrutura com uma largura e uma altura.',
        'Uma largura é um número.',
        'Uma altura é um número.',
        'Um nó é uma estrutura com um número denominado valor.',
        'Uma elipse é uma estrutura com uma caixa, uma string denominada nome, um próximo nó (referência) e 2 números denominados raios.',
        'Um vértice é uma lista com um número denominado x.',
    ];

    const vertices = [
        'Atribua 1 para o x deste vértice.',
        'Acrescente o vértice aos vértices.',
        'Crie o vértice.',
        'Atribua 2 para o x deste vértice.',
        'Acrescente o vértice aos vértices.',
    ];

    it('Análise', () => {
        const [limpe] = analisar(['Limpe a frase deste termo.']);
        expect(limpe).toBeInstanceOf(Limpe);
        expect(limpe.alvo.campo).toBe('frase');
    });

    it('Uma rotina de mesmo nome guarda o comando como alternativa', () => {
        const declaracoes = analisar([
            'Rotina para que se limpe uma fração:',
            '  Escreva "rotina".',
            'Limpe a string.',
        ]);
        expect(declaracoes[1]).toBeInstanceOf(Chamada);
        expect(declaracoes[1].alternativa).toBeInstanceOf(Limpe);
    });

    it('Números, textos e sinalizadores voltam ao valor inicial, mesmo sem tipo declarado', async () => {
        const saidas = await executar([
            'Atribua 4 para um contador.',
            'Atribua "x" para uma frase.',
            'Atribua sim para um sinalizador.',
            'Limpe o contador.',
            'Limpe a frase.',
            'Limpe o sinalizador.',
            'Escreva o contador.',
            'Se a frase estiver vazia, escreva "vazia".',
            'Se o sinalizador estiver inativo, escreva "inativo".',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['0', 'vazia', 'inativo']);
    });

    it('Estruturas e campos de estruturas', async () => {
        const saidas = await executar([
            ...tipos,
            'Atribua 5 para a largura desta caixa desta elipse.',
            'Atribua "e" para o nome desta elipse.',
            'Limpe a caixa desta elipse.',
            'Escreva a elipse.',
            'Atribua 7 para a altura desta caixa desta elipse.',
            'Atribua o nó ao próximo nó desta elipse.',
            'Limpe a elipse.',
            'Escreva a elipse.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual([
            '{"caixa":{"largura":0,"altura":0},"nome":"e","próximo nó":null,"raios":[0,0]}',
            '{"caixa":{"largura":0,"altura":0},"nome":"","próximo nó":null,"raios":[0,0]}',
        ]);
    });

    it('Uma estrutura apontada por um campo de referência é limpa no lugar', async () => {
        const saidas = await executar([
            ...tipos,
            'Atribua 9 para o valor deste nó.',
            'Atribua o nó ao próximo nó desta elipse.',
            'Limpe o próximo nó desta elipse.',
            'Escreva o nó.', // O mesmo nó, apontado pela referência.
            'Esvazie o próximo nó desta elipse.',
            'Limpe o próximo nó desta elipse.',
            'Se o próximo nó desta elipse for inexistente, escreva "continua inexistente".',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['{"valor":0}', 'continua inexistente']);
    });

    it('Um item de lista é limpo no lugar e continua na lista', async () => {
        const saidas = await executar([
            ...tipos,
            ...vertices,
            'Limpe o vértice.',
            'Escreva os vértices.',
            'Atribua 3 para o x deste vértice.',
            'Limpe o primeiro vértice destes vértices.',
            'Escreva os vértices.',
            'Esvazie o vértice.',
            'Limpe o vértice.',
            'Se o vértice for inexistente, escreva "continua inexistente".',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['[{"x":1},{"x":0}]', '[{"x":0},{"x":3}]', 'continua inexistente']);
    });

    it('Uma lista perde todos os seus itens', async () => {
        const saidas = await executar([
            ...tipos,
            ...vertices,
            'Limpe os vértices.',
            'Escreva os vértices.',
            'Acrescente o vértice aos outros vértices.',
            'Escreva os outros vértices.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['[]', '[{"x":2}]']);
    });

    it('Uma rotina de mesmo nome tem precedência quando os tipos correspondem', async () => {
        const saidas = await executar([
            'Uma fração é uma estrutura com um numerador e um denominador.',
            'Um numerador é um número.',
            'Um denominador é um número.',
            'Rotina para que se limpe uma fração:',
            '  Atribua 0 para o numerador desta fração.',
            '  Atribua 1 para o denominador desta fração.',
            'Atribua 3 para o numerador desta fração.',
            'Limpe a fração.',
            'Escreva a fração.',
            'Atribua 5 para um número.',
            'Limpe o número.',
            'Escreva o número.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['{"numerador":0,"denominador":1}', '0']);
    });
});
