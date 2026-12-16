import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Axioma } from "../../fontes/declaracoes/axioma";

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

    it('Negação antes de qualquer palavra do cabeçalho, e formas de "parecer" e "dever"', async () => {
        await executar([
            'Função para que se determine se um número parece ser grande:',
            '  Se o número for maior do que 10, diga sim.',
            '  Diga não.',
            'Função para que se determine se um número deveria ser ignorado:',
            '  Se o número for 0, diga sim.',
            '  Diga não.',
            'Função para que se determine se o usuário decidiu-se:',
            '  Diga não.',
            'Se 5 não parece ser grande, escreva "pequeno".',
            'Se 0 deveria ser ignorado, escreva "ignorado".',
            'Se 1 não deveria ser ignorado, escreva "mantido".',
            'Se o usuário não decidiu-se, escreva "indeciso".',
        ]);
        expect(saidas).toEqual(['pequeno', 'ignorado', 'mantido', 'indeciso']);
    });

    it('Artigos definidos se equivalem ao casar com o cabeçalho: "Atualize o tela"', async () => {
        await executar([
            'Rotina para que se atualize a tela:',
            '  Escreva "atualizada".',
            'Atualize o tela.',
        ]);
        expect(saidas).toEqual(['atualizada']);
    });

    it('"Desaloque" é sinônimo de "Destrua", também para rotinas', async () => {
        await executar([
            'Uma imagem é uma estrutura com um número denominado largura.',
            'Rotina para que se destrua uma imagem:',
            '  Escreva "destruída".',
            'Crie uma imagem.',
            'Desaloque a imagem.',
        ]);
        expect(saidas).toEqual(['destruída']);
    });

    it('"denominado" dá nome a um parâmetro de cabeçalho', async () => {
        await executar([
            'Um nome é uma string.',
            'Rotina para que se compile um termo usando um nome denominado nome da estrutura:',
            '  Escreva o nome da estrutura.',
            'Compile 1 usando "caixa".',
        ]);
        expect(saidas).toEqual(['caixa']);
    });

    it('"estrutura" continua o nome de um parâmetro: "um campo de estrutura"', async () => {
        await executar([
            'Um campo de estrutura é uma estrutura com um número denominado x.',
            'Rotina para que se mostre um campo de estrutura:',
            '  Escreva o x deste campo de estrutura.',
            'Atribua 3 ao x dum campo de estrutura.',
            'Mostre o campo de estrutura.',
        ]);
        expect(saidas).toEqual(['3']);
    });

    it('"inexistente" como valor, "no" como destino e "à" antes do valor em "Atribua"', async () => {
        await executar([
            'Uma caixa é uma estrutura com um número denominado x.',
            'Atribua 5 ao x duma caixa.',
            'Atribua inexistente no x desta caixa.',
            'Se o x desta caixa for inexistente, escreva "inexistente".',
            'Atribua 7 para um número.',
            'Atribua ao número ao x desta caixa.',
            'Escreva o x desta caixa.',
        ]);
        expect(saidas).toEqual(['inexistente', '7']);
    });
});
