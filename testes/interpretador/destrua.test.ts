import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Destrua } from "../../fontes/declaracoes/destrua";
import { Chamada } from "../../fontes/declaracoes/chamada";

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

    it('Uma lista tem todos os itens destruídos e fica vazia, e continua usável', async () => {
        const saidas = await executar([
            ...poligono,
            'Destrua os vértices deste polígono.',
            'Escreva o polígono.',
            'Crie o vértice.',
            'Atribua 5 para o x deste vértice.',
            'Acrescente o vértice aos vértices deste polígono.',
            'Escreva os vértices deste polígono.',
        ]);
        expect(interpretador.erros).toHaveLength(0);
        expect(saidas).toEqual(['{"vértices":[],"centro":{"x":9},"destaque":null}', '[{"x":5}]']);
    });

    it('Destrói os itens e listas que o item contém, mas não os apontados por referências', async () => {
        const saidas = await executar([
            ...poligono,
            'Crie um vértice destacado.',
            'Atribua 7 para o x deste vértice destacado.',
            'Acrescente o vértice destacado aos vértices destacados.',
            'Atribua o vértice destacado ao destaque deste polígono.',
            'Atribua o centro deste polígono para um centro guardado.',
            'Destrua o polígono.',
            'Se o polígono for inexistente, escreva "inexistente".',
            'Escreva os polígonos.',
            'Escreva os vértices destacados.',
            'Escreva o x deste vértice destacado.',
            'Escreva o centro guardado.',
        ]);
        expect(saidas).toEqual(['inexistente', '[]', '[{"x":7}]', '7']);
        expect(interpretador.erros[0].erroInterno.message).toMatch(/"centro guardado" aponta para um item do tipo "vértice" que foi destruído/);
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

    describe('Uso depois de destruir', () => {
        /** "o vértice guardado" e "o alvo desta caixa" continuam apontando para o vértice destruído na linha 7. */
        const destruido = [
            'Um vértice é uma lista com um número denominado x.',
            'Uma caixa é uma estrutura com um vértice denominado canto e um vértice denominado alvo (referência).',
            'Atribua 4 para o x deste vértice.',
            'Acrescente o vértice aos vértices.',
            'Atribua o vértice para um vértice guardado.',
            'Atribua o vértice ao alvo desta caixa.',
            'Destrua o vértice.',
        ];

        it.each([
            ['Escreva o vértice guardado.', 'usá-lo em "escreva"', 'vértice guardado'],
            ['Escreva o x deste vértice guardado.', 'acessar o campo "x" de "vértice guardado"', 'vértice guardado'],
            ['Atribua 1 para o x deste alvo desta caixa.', 'acessar o campo "x" de "alvo de caixa"', 'alvo de caixa'],
            ['Acrescente o vértice guardado aos outros vértices.', 'usá-lo em "acrescente"', 'vértice guardado'],
            ['Insira o vértice guardado aos vértices após o vértice guardado.', 'usá-lo em "insira"', 'vértice guardado'],
            ['Obtenha o vértice guardado desde os vértices.', 'usá-lo em "obtenha"', 'vértice guardado'],
            ['Limpe o vértice guardado.', 'usá-lo em "limpe"', 'vértice guardado'],
            ['Destrua o alvo desta caixa.', 'usá-lo em "destrua"', 'alvo de caixa'],
        ])('Erro: "%s"', async (frase, uso, nome) => {
            await executar([...destruido, frase]);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                `"${nome}" aponta para um item do tipo "vértice" que foi destruído na linha 7, ` +
                `então não é possível ${uso}. Use "Crie" ou atribua outro item a "${nome}" antes.`
            );
        });

        it('Copiar, comparar, permutar e substituir o ponteiro continuam permitidos', async () => {
            const saidas = await executar([
                ...destruido,
                'Escreva a caixa.',
                'Atribua o vértice guardado para um outro vértice.',
                'Se o outro vértice for o alvo desta caixa, escreva "mesmo item".',
                'Se o vértice guardado não for inexistente, escreva "não é inexistente".',
                'Permute o vértice guardado com o vértice.',
                'Esvazie o vértice.',
                'Crie o vértice guardado.',
                'Atribua 2 para o x deste vértice guardado.',
                'Escreva o vértice guardado.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '{"canto":{"x":0},"alvo":"(vértice destruído)"}',
                'mesmo item', 'não é inexistente', '{"x":2}',
            ]);
        });

        it('Os itens destruídos junto com o dono também ficam marcados', async () => {
            await executar([
                'Um vértice é uma lista com um número denominado x.',
                'Um polígono é uma lista com uns vértices.',
                'Acrescente o vértice aos vértices deste polígono.',
                'Destrua o polígono.',
                'Escreva o x deste vértice.',
            ]);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/"vértice" aponta para um item do tipo "vértice" que foi destruído na linha 4/);
        });
    });
});
