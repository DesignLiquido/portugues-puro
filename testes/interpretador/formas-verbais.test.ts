import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Condições que chamam funções com outras formas verbais', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos } = new Lexador().mapear(linhas);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
        expect(interpretador.erros).toEqual([]);
    };

    it('Ser e estar valem o mesmo: "Se a cor estiver transparente" chama "uma cor é transparente"', async () => {
        await executar([
            'Uma cor é um número.',
            'Função para que se determine se uma cor é transparente:',
            '  Se a cor for 0, diga sim.',
            '  Diga não.',
            'Atribua 0 para uma cor.',
            'Se a cor estiver transparente, escreva "transparente".',
            'Atribua 5 para a cor.',
            'Se a cor não estiver transparente, escreva "opaca".',
            'Se a cor for transparente, escreva "erro".',
        ]);
        expect(saidas).toEqual(['transparente', 'opaca']);
    });

    it('Aceita "são", "forem", "estão" e "estiverem" para o mesmo cabeçalho', async () => {
        await executar([
            'Uma cor é um número.',
            'Função para que se determine se uma cor e uma segunda cor são iguais:',
            '  Se a cor for a segunda cor, diga sim.',
            '  Diga não.',
            'Atribua 1 para uma cor.',
            'Atribua 1 para uma segunda cor.',
            'Se a cor e a segunda cor forem iguais, escreva "forem".',
            'Se a cor e a segunda cor estiverem iguais, escreva "estiverem".',
            'Se a cor e a segunda cor estão iguais, escreva "estão".',
        ]);
        expect(saidas).toEqual(['forem', 'estiverem', 'estão']);
    });

    it('Aceita o futuro do subjuntivo de outros verbos: "Se existir" chama "determine se existe"', async () => {
        await executar([
            'O problema é um número igual a 1.',
            'Função para que se determine se existe algum problema de compilação:',
            '  Se o problema for 1, diga sim.',
            '  Diga não.',
            'Se existir algum problema de compilação, escreva "problema".',
            'Atribua 0 ao problema.',
            'Se não existir algum problema de compilação, escreva "sem problema".',
        ]);
        expect(saidas).toEqual(['problema', 'sem problema']);
    });

    it('Encerra o nome do argumento em qualquer forma equivalente do verbo do cabeçalho', async () => {
        await executar([
            'Um tipo é uma string.',
            'Função para que se determine se um tipo pode ser reduzido para uma string:',
            '  Se o tipo for a string, diga sim.',
            '  Diga não.',
            'Atribua "número" para um tipo.',
            'Se o tipo puder ser reduzido para "número", escreva "pode".',
        ]);
        expect(saidas).toEqual(['pode']);
    });

    it('Aceita "não" antes de "foi"', async () => {
        await executar([
            'Um evento é um número.',
            'Função para que se determine se um evento foi alterado:',
            '  Se o evento for 1, diga sim.',
            '  Diga não.',
            'Atribua 0 para um evento.',
            'Se o evento não foi alterado, escreva "intacto".',
        ]);
        expect(saidas).toEqual(['intacto']);
    });

    it('"nada" nega "algo" ou "something" no cabeçalho, como em Plain English', async () => {
        await executar([
            'Uma caixa de texto é uma estrutura com um número denominado seleção.',
            'Função para que se determine se something está selecionado em uma caixa de texto:',
            '  Se a seleção desta caixa de texto for 0, diga não.',
            '  Diga sim.',
            'Função para que se determine se algo está marcado em uma caixa de texto:',
            '  Diga não.',
            'Se nada estiver selecionado na caixa de texto, escreva "nada selecionado".',
            'Atribua 3 à seleção desta caixa de texto.',
            'Se something estiver selecionado na caixa de texto, escreva "algo selecionado".',
            'Se nada estiver selecionado na caixa de texto, escreva "erro".',
            'Se nada estiver marcado na caixa de texto, escreva "nada marcado".',
            'Se algo estiver marcado na caixa de texto, escreva "erro".',
        ]);
        expect(saidas).toEqual(['nada selecionado', 'algo selecionado', 'nada marcado']);
    });
});
