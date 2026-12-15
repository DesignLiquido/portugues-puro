import { Lexador } from '../fontes/lexador/lexador';

describe('Lexador', () => {
    let lexador: Lexador;

    beforeEach(() => {
        lexador = new Lexador();
    });

    describe('mapear()', () => {
        it('"Uma contagem é um número."', () => { 
            const resultado = lexador.mapear(["Uma contagem é um número."]);
            expect(resultado).toBeTruthy(); // Espera que o resultado seja true
                                            // Em Javascript existem 6 valores falsy: false, 0, "", null, undefined e NaN.
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos).toHaveLength(6);
            
        });

        it('"Um nome é uma string."', () => { 
            const resultado = lexador.mapear(["Um nome é uma string."]);
            expect(resultado).toBeTruthy(); 
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos).toHaveLength(6);
        });

        it('"Atribua $4D2 para um número hexadecimal."', () => {
            const resultado = lexador.mapear(["Atribua $4D2 para um número hexadecimal."]);
            expect(resultado).toBeTruthy(); 
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos).toHaveLength(7);
        });

        it('Números não geram erros nem consomem o caractere seguinte', () => {
            const resultado = lexador.mapear(["Atribua 1 para um número."]);
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos.map(s => s.lexema)).toEqual(['Atribua', '1', 'para', 'um', 'número', '.']);
        });

        it('Palavras e números no final da linha', () => {
            const resultado = lexador.mapear(["Uma caixa é uma estrutura com", "Um tamanho de 10", "e Uma altura."]);
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos.map(s => s.lexema)).toEqual([
                'Uma', 'caixa', 'é', 'uma', 'estrutura', 'com',
                'Um', 'tamanho', 'de', '10',
                'e', 'Uma', 'altura', '.'
            ]);
            expect(resultado.simbolos[5].linha).toBe(1);
            expect(resultado.simbolos[6].linha).toBe(2);
        });

        it('Linhas vazias são ignoradas', () => {
            const resultado = lexador.mapear(["Escreva \"a\".", "", "Escreva \"b\"."]);
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos).toHaveLength(6);
            expect(resultado.simbolos[3].linha).toBe(3);
        });

        describe('Comentários', () => {
            it('Comentário de linha inteira', () => {
                const resultado = lexador.mapear(["\\ Isto é um comentário.", "Uma contagem é um número."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos).toHaveLength(6);
                expect(resultado.simbolos[0].linha).toBe(2);
            });

            it('Comentário no final da linha', () => {
                const resultado = lexador.mapear(["Uma contagem é um número. \\ 32 bits", "Um nome é uma string."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos).toHaveLength(12);
            });

            it('Comentário na última linha', () => {
                const resultado = lexador.mapear(["Uma contagem é um número. \\ fim"]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos).toHaveLength(6);
            });

            it('Observação entre colchetes', () => {
                const resultado = lexador.mapear(["Um grau é um número [cujos valores vão de 0 até 3599]."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos.map(s => s.lexema)).toEqual(['Um', 'grau', 'é', 'um', 'número', '.']);
            });

            it('Observação em várias linhas', () => {
                const resultado = lexador.mapear(["Um grau é [uma observação", "longa] um número."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos).toHaveLength(6);
            });

            it('Observação não finalizada gera erro', () => {
                const resultado = lexador.mapear(["Um grau é um número [sem fim."]);
                expect(resultado.erros).toHaveLength(1);
                expect(resultado.erros[0].mensagem).toMatch(/Observação não finalizada/);
            });
        });
    });    
});
