import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Nomes com símbolos de palavra', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos, erros } = new Lexador().mapear(linhas);
        expect(erros).toEqual([]);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
        expect(interpretador.erros).toEqual([]);
    };

    it('"recipiente#" é um parâmetro diferente de "recipiente", como na biblioteca original', async () => {
        await executar([
            'Um recipiente é um número.',
            'Um recipiente# é um número.',
            'Rotina para que se some um recipiente usando um recipiente#:',
            '  Escreva o recipiente mais o recipiente#.',
            'Some 2 usando 40.',
        ]);
        expect(saidas).toEqual(['42']);
    });

    it('Variáveis globais com apóstrofo e "&" no nome são diferentes entre si', async () => {
        await executar([
            "O 'A' maiúsculo é um byte igual a 65.",
            "O 'a' minúsculo é um byte igual a 97.",
            'A letra Œ maiúscula é um byte igual a 140.',
            'A letra œ minúscula é um byte igual a 156.',
            'O modo de leitura&gravação é um número igual a 3.',
            "Escreva o 'A' maiúsculo.",
            "Escreva o 'a' minúsculo.",
            'Escreva a letra Œ maiúscula.',
            'Escreva a letra œ minúscula.',
            'Escreva o modo de leitura&gravação.',
        ]);
        expect(saidas).toEqual(['65', '97', '140', '156', '3']);
    });
});
