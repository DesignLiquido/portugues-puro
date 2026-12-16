import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";
import { Axioma } from "../fontes/declaracoes/axioma";

describe('Definições da biblioteca original', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const analisar = (linhas: string[]) => new AvaliadorSintatico().analisar(new Lexador().mapear(linhas).simbolos);

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        await interpretador.interpretar(analisar(linhas));
        expect(interpretador.erros).toEqual([]);
    };

    it('"Um X é um ponteiro para um Y" guarda o tipo apontado', () => {
        const declaracoes = analisar([
            'Um ponteiro é um número.',
            'Um caractere inicial é um ponteiro [que aponta] para um byte.',
            'Uma lista é um ponteiro para uma lista estruturada.',
        ]);
        const axiomas = declaracoes.filter(d => d instanceof Axioma) as Axioma[];
        expect(axiomas.map(a => [a.nome, a.nomeBase, a.apontaPara])).toEqual([
            ['ponteiro', 'número', undefined],
            ['caractere inicial', 'ponteiro', 'byte'],
            ['lista', 'ponteiro', 'lista estruturada'],
        ]);
    });

    it('O ponteiro vale como o tipo base', async () => {
        await executar([
            'Um ponteiro é um número.',
            'Um endereço de byte é um ponteiro para um byte.',
            'Atribua 40 para um endereço de byte.',
            'Escreva o endereço de byte.',
        ]);
        expect(saidas).toEqual(['40']);
    });

    it('Cabeçalhos seguidos, mesmo terminados em ":", são alternativas da mesma rotina', async () => {
        await executar([
            'Rotina para que se inverta um número:',
            'Rotina para que se reverta um número:',
            '  Escreva o número.',
            'Inverta 1.',
            'Reverta 2.',
        ]);
        expect(saidas).toEqual(['1', '2']);
    });

    it('Uma função seguida de uma rotina não é alternativa dela', () => {
        expect(() => analisar([
            'Função para que se determine se um número é grande:',
            'Rotina para que se reverta um número:',
            '  Escreva o número.',
        ])).toThrow(/não tem corpo/);
    });

    it('Nomes de globais com palavras da linguagem: "o símbolo menor do que"', async () => {
        await executar([
            'Um byte é um número.',
            'O símbolo menor do que é um byte igual a 60.',
            'Atribua 60 para um número.',
            'Se o número for o símbolo menor do que, escreva "menor".',
            'Se o número for menor do que 61, escreva "comparação".',
            'Escreva o símbolo menor do que.',
        ]);
        expect(saidas).toEqual(['menor', 'comparação', '60']);
    });

    it('Nomes de globais com sinais: "o sinal de /milheiro"', async () => {
        await executar([
            'Um byte é um número.',
            'O sinal de /milheiro é um byte igual a 137.',
            'Escreva o sinal de /milheiro.',
        ]);
        expect(saidas).toEqual(['137']);
    });

    it('"a" antes de artigo indefinido é o destino de "Atribua"', async () => {
        await executar([
            'Atribua 4 a uns twips.',
            'Atribua os twips dividido por 2 a uns outros twips.',
            'Escreva os outros twips.',
        ]);
        expect(saidas).toEqual(['2']);
    });
});
