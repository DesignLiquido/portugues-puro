import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";

describe('Interpretador', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;
    let interpretador: Interpretador;

    beforeEach(() => { // Realizado antes de cada teste
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
        interpretador = new Interpretador();
    });

    describe('interpretar()', () => { // Agrupamento de testes
        it('"Escreva "123"."', async () => { 
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida; 
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear(['Escreva "123".']); 
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("123");
        });

        it('"Atribua "123" para um texto."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear(['Escreva "123".']);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("123");
        });

        it('"Atribua "123" para um texto. Escreva o texto."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear(['Atribua "123" para um texto.', 'Escreva o texto.']);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("123");
        });

        it('"Atribua 1 para um número. Atribua o número para uma contagem."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear([
                'Atribua 1 para um número.', 
                'Atribua o número para uma contagem.',
                'Escreva a contagem.'
            ]);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("1");
        });

        describe('Comentários, estruturas e possessivos', () => {
            async function executar(linhas: string[]): Promise<string[]> {
                const saidas: string[] = [];
                interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
                const resultadoLexador = lexador.mapear(linhas);
                expect(resultadoLexador.erros).toHaveLength(0);
                const declaracoes = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                await interpretador.interpretar(declaracoes);
                return saidas;
            }

            it('Exemplo do README: "Atribua "João" para uma string denominada nome."', async () => {
                const saidas = await executar([
                    'Atribua "João" para uma string denominada nome.',
                    'Escreva o nome.'
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['João']);
            });

            it('Axiomas são executados sem erro e definem o valor inicial', async () => {
                const saidas = await executar([
                    'Uma contagem é um número.',
                    'Escreva a contagem.'
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['0']);
            });

            it('Atribuição e leitura de campos por possessivo', async () => {
                const saidas = await executar([
                    '\\ Uma caixa simples.',
                    'Uma caixa é uma estrutura com',
                    '  Uma largura e',
                    '  Uma altura. [em twips]',
                    'Uma largura é um número.',
                    'Uma altura é um número.',
                    '',
                    'Atribua 10 para a largura desta caixa.',
                    'Atribua 20 para a altura desta caixa.',
                    'Escreva a largura desta caixa.',
                    'Escreva a altura desta caixa.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['10', '20']);
            });

            it('Campos ainda não atribuídos têm o valor inicial do seu tipo, deduzido pelo nome', async () => {
                const saidas = await executar([
                    'Uma coordenada é um número.',
                    'Uma localização é uma estrutura com uma coordenada X e uma coordenada Y e uma string denominada rótulo.',
                    'Escreva a coordenada X desta localização.',
                    'Escreva a localização.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['0', '{"coordenada x":0,"coordenada y":0,"rótulo":""}']);
            });

            it('Estruturas aninhadas e possessivos encadeados', async () => {
                const saidas = await executar([
                    'Uma caixa é uma estrutura com uma origem e uma largura.',
                    'Uma origem é uma estrutura com uma coordenada X e uma coordenada Y.',
                    'Uma coordenada é um número.',
                    'Uma largura é um número.',
                    'Atribua 7 para a coordenada Y desta origem desta caixa.',
                    'Atribua a coordenada Y desta origem desta caixa para a largura desta caixa.',
                    'Escreva a largura desta caixa.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['7']);
            });

            it('Atribuir uma estrutura a outra faz uma cópia', async () => {
                const saidas = await executar([
                    'Uma caixa é uma estrutura com uma largura.',
                    'Uma largura é um número.',
                    'Atribua 5 para a largura desta caixa.',
                    'Atribua a caixa para uma caixa reserva.',
                    'Atribua 9 para a largura desta caixa.',
                    'Escreva a largura desta caixa reserva.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['5']);
            });

            it('Campo inexistente gera erro em tempo de execução', async () => {
                await executar([
                    'Uma caixa é uma estrutura com uma largura.',
                    'Escreva a profundidade desta caixa.',
                ]);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toBe('"caixa" não possui o campo "profundidade".');
            });

            it('Possessivo sobre algo que não é estrutura gera erro', async () => {
                await executar([
                    'Atribua 3 para um número.',
                    'Escreva a largura deste número.',
                ]);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toMatch(/"número" não é uma estrutura/);
            });
        });

        it.skip('"Atribua $4D2 para um número hexadecimal."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear([
                'Atribua $4D2 para um número hexadecimal.', 
                'Converta o número hexadecimal para um número decimal.',
                'Escreva o número decimal.'
            ]);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("1234");
        });

        /*
        it('"Atribua 1/2 para uma fração."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear([
                'Atribua 1/2 para uma fração.', 
                'Escreva a fração.'
            ]);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("1/2");
        });

        

        

        it('"Atribua 1-1/2 para um número misto."', async () => {
            let retornoSaida: string = '';
            const funcaoDeRetorno = (saida: string) => retornoSaida = saida;
            interpretador.funcaoDeRetorno = funcaoDeRetorno;
            const resultadoLexador = lexador.mapear([
                'Atribua 1-1/2 para um número mistoo.', 
                'Escreva o número misto.'
            ]);
            const resultadoAvaliadorSintatico = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            await interpretador.interpretar(resultadoAvaliadorSintatico);

            expect(retornoSaida).toBe("1-1/2"); // TODO: Verificar se podemos manter o traço nos números mistos ou se devemos substituir por um espaço
        });

        

        */
    });
});
