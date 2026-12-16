import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";
import { Destrua } from "../fontes/declaracoes/destrua";
import { Chamada } from "../fontes/declaracoes/chamada";

describe('Destrua', () => {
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

    /** Um polígono, na lista "os polígonos", com três vértices, um centro e um destaque. */
    const poligono = [
        'Um vértice é uma lista com um número denominado x.',
        'Um polígono é uma lista com uns vértices, um vértice denominado centro e um vértice denominado destaque (referência).',
        'Atribua 1 para o x deste vértice.',
        'Acrescente o vértice aos vértices deste polígono.',
        'Crie o vértice.',
        'Atribua 2 para o x deste vértice.',
        'Acrescente o vértice aos vértices deste polígono.',
        'Crie o vértice.',
        'Atribua 3 para o x deste vértice.',
        'Acrescente o vértice aos vértices deste polígono.',
        'Atribua 9 para o x deste centro deste polígono.',
        'Acrescente o polígono aos polígonos.',
    ];

    it('Análise', () => {
        const [destrua] = analisar(['Destrua as linhas de texto desta caixa de texto.']);
        expect(destrua).toBeInstanceOf(Destrua);
        expect(destrua.alvo.campo).toBe('linhas de texto');
    });

    it('Uma rotina de mesmo nome guarda o comando como alternativa', () => {
        const declaracoes = analisar([
            'Rotina para que se destrua um soquete:',
            '  Escreva "rotina".',
            'Destrua o vértice.',
        ]);
        expect(declaracoes[1]).toBeInstanceOf(Chamada);
        expect(declaracoes[1].alternativa).toBeInstanceOf(Destrua);
    });

    it('Um item sai da sua lista e passa a ser inexistente', async () => {
        const saidas = await executar([
            ...poligono,
            'Destrua o vértice.',
            'Escreva os vértices deste polígono.',
            'Se o vértice for inexistente, escreva "inexistente".',
            'Destrua o vértice.', // Destruir um item inexistente não faz nada.
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['[{"x":1},{"x":2}]', 'inexistente']);
    });

    it('Um item apontado por um campo de encadeamento é destruído e a lista se religa', async () => {
        const saidas = await executar([
            ...poligono,
            'Destrua o próximo vértice deste primeiro vértice destes vértices deste polígono.',
            'Escreva os vértices deste polígono.',
            'Escreva o x deste próximo vértice deste primeiro vértice destes vértices deste polígono.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['[{"x":1},{"x":3}]', '3']);
    });

    it('Uma lista tem todos os itens destruídos e fica vazia', async () => {
        const saidas = await executar([
            ...poligono,
            'Atribua o primeiro vértice destes vértices deste polígono para um vértice guardado.',
            'Destrua os vértices deste polígono.',
            'Escreva o polígono.',
            'Se o próximo vértice deste vértice guardado for inexistente, escreva "desligado".',
            'Acrescente o vértice guardado aos outros vértices.',
            'Escreva os outros vértices.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['{"vértices":[],"centro":{"x":9},"destaque":null}', 'desligado', '[{"x":1}]']);
    });

    it('Destrói os itens e listas que o item contém, mas não os apontados por referências', async () => {
        const saidas = await executar([
            ...poligono,
            'Crie um vértice destacado.',
            'Atribua 7 para o x deste vértice destacado.',
            'Acrescente o vértice destacado aos vértices destacados.',
            'Atribua o vértice destacado ao destaque deste polígono.',
            'Atribua o polígono para um polígono guardado.',
            'Destrua o polígono.',
            'Se o polígono for inexistente, escreva "inexistente".',
            'Escreva os polígonos.',
            'Escreva os vértices deste polígono guardado.',
            'Se o centro deste polígono guardado for inexistente, escreva "centro destruído".',
            'Escreva os vértices destacados.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['inexistente', '[]', '[]', 'centro destruído', '[{"x":7}]']);
    });

    it('A rotina gerada pelo compilador original, escrita na linguagem, tem o mesmo efeito', async () => {
        const saidas = await executar([
            'Um vértice é uma lista com um número denominado x.',
            'Rotina para que se descarte uns vértices:',
            '  Itere.',
            '    Se o primeiro vértice destes vértices for inexistente, retorne.',
            '    Atribua o primeiro vértice destes vértices para um vértice.',
            '    Remova o vértice desde os vértices.',
            '    Destrua o vértice.',
            '  Reitere.',
            'Acrescente o vértice aos vértices.',
            'Crie o vértice.',
            'Acrescente o vértice aos vértices.',
            'Descarte os vértices.',
            'Escreva os vértices.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['[]']);
    });

    it('Só itens de lista e listas podem ser destruídos', async () => {
        await executar(['Atribua 5 para um número.', 'Destrua o número.']);
        expect(interpretador.erros[0].erroInterno.message).toBe(
            '"número" não é um item de lista nem uma lista, então não pode ser destruído. Para devolvê-lo ao valor inicial, use "Limpe".'
        );
    });
});
