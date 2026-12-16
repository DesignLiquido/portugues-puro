import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Comandos de baixo nível do original', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos } = new Lexador().mapear(linhas);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
    };

    describe('Aloque', () => {
        it('Dá ao conceito os valores iniciais do seu tipo, como "Crie"', async () => {
            await executar([
                'Um vértice é uma estrutura com um número denominado x e um número denominado y.',
                'Aloque memória para um vértice.',
                'Atribua 3 para o x deste vértice.',
                'Escreva o x deste vértice.',
                'Aloque memória para o vértice.',
                'Escreva o x deste vértice.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['3', '0']);
        });

        it('Aceita nomes com hífen, como na biblioteca original', async () => {
            await executar([
                'Um grupo data-hora é uma estrutura com um número denominado ano.',
                'Aloque memória para um grupo data-hora.',
                'Escreva o ano deste grupo data-hora.',
            ]);
            expect(interpretador.erros).toEqual([]);
            expect(saidas).toEqual(['0']);
        });

        it('Exige "memória para"', async () => {
            await expect(executar(['Aloque o vértice.'])).rejects.toThrow(/Esperado "memória" após "Aloque"/);
            await expect(executar(['Aloque memória o vértice.'])).rejects.toThrow(/Esperado "para" após "memória"/);
        });
    });

    describe('Decodifique', () => {
        it('É lido dentro de rotinas, mas executá-lo é um erro', async () => {
            await executar([
                'Rotina para que se pegue o registrador:',
                '  Decodifique $C7C001000000. \\ mov eax,1',
                'Escreva "antes".',
                'Pegue o registrador.',
                'Escreva "depois".',
            ]);
            expect(saidas).toEqual(['antes']);
            expect(interpretador.erros[0].erroInterno.message).toBe('"Decodifique $C7C001000000" insere código de máquina, que não pode ser executado aqui.');
        });

        it('Exige o código em hexadecimal', async () => {
            await expect(executar(['Decodifique 12.'])).rejects.toThrow(/Esperado o código de máquina em hexadecimal/);
        });
    });
});
