import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";

describe('Tipos base de estruturas', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;
    let interpretador: Interpretador;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
        interpretador = new Interpretador();
    });

    async function executar(linhas: string[]): Promise<string[]> {
        const saidas: string[] = [];
        interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
        const resultadoLexador = lexador.mapear(linhas);
        expect(resultadoLexador.erros).toHaveLength(0);
        await interpretador.interpretar(avaliadorSintatico.analisar(resultadoLexador.simbolos));
        return saidas;
    }

    const caixa = 'Uma caixa é uma estrutura com um número denominado largura.';
    const caixaArredondada = 'Uma caixa arredondada é uma caixa com um número denominado largura e um número denominado raio.';

    describe('Campos', () => {
        it('Sem campos próprios, o tipo copia os campos do tipo base', async () => {
            const saidas = await executar([
                'Um ponto é uma estrutura com um número denominado x e um número denominado y.',
                'Um ponto colorido é um ponto.',
                'Atribua 3 para o x deste ponto colorido.',
                'Escreva o ponto colorido.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"x":3,"y":0}']);
        });

        it('Com campos próprios, o tipo tem só os seus campos, como no compilador original', async () => {
            const saidas = await executar([
                caixa,
                'Uma caixa colorida é uma caixa com uma string denominada cor.',
                'Escreva a caixa colorida.',
                'Escreva a largura desta caixa colorida.',
            ]);
            expect(saidas).toEqual(['{"cor":""}']);
            expect(interpretador.erros[0].erroInterno.message).toBe('"caixa colorida" não possui o campo "largura".');
        });

        it('Em cadeia, cada tipo copia os campos do seu tipo base', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Atribua 4 para o raio desta caixa macia.',
                'Escreva a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":0,"raio":4}']);
        });
    });

    describe('Rotinas', () => {
        it('Uma rotina para o tipo base aceita os tipos derivados, em qualquer nível', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Rotina para que se meça uma caixa:',
                '  Escreva a largura desta caixa.',
                'Atribua 7 para a largura desta caixa arredondada.',
                'Atribua 9 para a largura desta caixa macia.',
                'Meça a caixa arredondada.',
                'Meça a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['7', '9']);
        });

        it('Entre rotinas que aceitam os argumentos, vale a mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Rotina para que se desenhe uma caixa:',
                '  Escreva "caixa".',
                'Rotina para que se desenhe uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Desenhe a caixa.',
                'Desenhe a caixa arredondada.',
                'Desenhe a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['caixa', 'arredondada', 'arredondada']);
        });

        it('A ordem das rotinas não importa para a escolha da mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Rotina para que se desenhe uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Rotina para que se desenhe uma caixa:',
                '  Escreva "caixa".',
                'Desenhe a caixa.',
                'Desenhe a caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['caixa', 'arredondada']);
        });

        it('Funções também escolhem a mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Função para que se determine se uma caixa é redonda:',
                '  Diga não.',
                'Função para que se determine se uma caixa arredondada é redonda:',
                '  Diga sim.',
                'Se a caixa arredondada for redonda, escreva "redonda".',
                'Se a caixa não for redonda, escreva "quadrada".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['redonda', 'quadrada']);
        });

        it('Uma rotina para o tipo derivado não aceita o tipo base', async () => {
            await executar([
                caixa,
                caixaArredondada,
                'Rotina para que se arredonde uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Arredonde a caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(1);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                'A rotina "Rotina para que se arredonde uma caixa arredondada" espera uma caixa arredondada, e "caixa" é uma caixa.'
            );
        });

        it('Valores de tipos simples também precisam ser aceitos pelos parâmetros', async () => {
            await executar([
                'Rotina para que se dobre um número:',
                '  Multiplique o número por 2.',
                'Atribua "dez" para uma string.',
                'Dobre a string.',
            ]);
            expect(interpretador.erros).toHaveLength(1);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                'A rotina "Rotina para que se dobre um número" espera um número, e "string" é o texto "dez".'
            );
        });
    });
});
