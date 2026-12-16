import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Expressões que antes terminavam em "Esperado ponto final"', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos } = new Lexador().mapear(linhas);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
        expect(interpretador.erros).toEqual([]);
    };

    it('"dum"/"duma" introduzem um dono novo', async () => {
        await executar([
            'Um par é uma estrutura com um número denominado x e um número denominado y.',
            'Atribua o x dum par para um número.',
            'Escreva o número.',
        ]);
        expect(saidas).toEqual(['0']);
    });

    it('"nil" e "nulo" valem um valor inexistente', async () => {
        await executar([
            'Atribua nil para um ponteiro.',
            'Atribua nulo para um segundo ponteiro.',
            'Se o ponteiro for o segundo ponteiro, escreva "iguais".',
        ]);
        expect(saidas).toEqual(['iguais']);
    });

    it('A barra divide dois valores', async () => {
        await executar([
            'Atribua 12 para um número.',
            'Atribua o número / 4 para um segundo número.',
            'Escreva o segundo número.',
        ]);
        expect(saidas).toEqual(['3']);
    });

    it('"dividido pelo" junta "por" e o artigo', async () => {
        await executar([
            'Atribua 4 para um divisor.',
            'Atribua 12 dividido pelo divisor para um número.',
            'Escreva o número.',
        ]);
        expect(saidas).toEqual(['3']);
    });

    it('"tal como um <tipo>" depois de um valor e depois do destino de "Atribua"', async () => {
        await executar([
            'Um byte é um número.',
            'Uma cifra é um byte.',
            'Atribua 7 para um byte.',
            'Atribua o byte tal como um byte para uma cifra.',
            'Atribua o byte à cifra tal como um byte.',
            'Escreva a cifra.',
        ]);
        expect(saidas).toEqual(['7']);
    });

    it('"estrutura" continua um nome composto: "um campo de estrutura"', async () => {
        await executar([
            'Um campo de estrutura é uma estrutura com um número denominado valor.',
            'Atribua 5 ao valor dum campo de estrutura.',
            'Escreva o valor deste campo de estrutura.',
        ]);
        expect(saidas).toEqual(['5']);
    });

    it('Um nome de parâmetro que termina numa conjunção fica inteiro, mesmo começando por um tipo', async () => {
        await executar([
            'Uma linha é um número.',
            'Rotina para que se reparta um número em umas linhas e umas linhas selecionadas e umas segundas linhas:',
            '  Escreva "repartido".',
            'Reparta 1 em umas linhas e umas linhas selecionadas e umas segundas linhas.',
        ]);
        expect(saidas).toEqual(['repartido']);
    });

    it('"s/" é uma palavra de nome: "o designador s/ barra invertida"', async () => {
        await executar([
            'Um designador é um número.',
            'Atribua 4 para um designador s/ barra invertida.',
            'Escreva o designador s/ barra invertida.',
        ]);
        expect(saidas).toEqual(['4']);
    });

    it('"dessa"/"desta" correspondem a "de um" no cabeçalho', async () => {
        await executar([
            'Uma caixa de texto é uma estrutura com um número denominado x.',
            'Rotina para que se ajuste o x de uma caixa de texto em um número:',
            '  Atribua o número ao x desta caixa de texto.',
            'Rotina para que se teste uma caixa de texto:',
            '  Ajuste o x dessa caixa de texto em 3.',
            '  Escreva o x desta caixa de texto.',
            'Teste uma caixa de texto.',
        ]);
        expect(saidas).toEqual(['3']);
    });
});
