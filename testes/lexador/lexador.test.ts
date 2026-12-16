import { Lexador } from '../../fontes/lexador/lexador';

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

        it.each([
            ['Escreva "diga ""olá"" a todos".', 'diga "olá" a todos'],
            ['Escreva """""".', '""'],
            ['Escreva """".', '"'],
            ['Escreva "".', ''],
        ])('Aspas duplicadas são aspas do próprio texto: %s', (linha, valor) => {
            const resultado = lexador.mapear([linha]);
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos[1].literal).toBe(valor);
            expect(resultado.simbolos[2].lexema).toBe('.');
        });

        it('Textos vazios seguidos de outros textos continuam separados', () => {
            const resultado = lexador.mapear(['Escreva "" junto com "a".']);
            expect(resultado.erros).toHaveLength(0);
            expect(resultado.simbolos.filter(s => s.literal === '' || s.literal === 'a')).toHaveLength(2);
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

        describe('Qualificadores', () => {
            it('Um qualificador é um único símbolo, com o texto interno normalizado como literal', () => {
                const resultado = lexador.mapear(["Centralize a caixa (  Horizontal  Mente )."]);
                expect(resultado.erros).toHaveLength(0);
                const qualificador = resultado.simbolos[3];
                expect(qualificador.tipo).toBe('QUALIFICADOR');
                expect(qualificador.lexema).toBe('(  Horizontal  Mente )');
                expect(qualificador.literal).toBe('horizontal mente');
                expect(resultado.simbolos[4].lexema).toBe('.');
            });

            it('Parênteses aninhados e pontuação dentro do qualificador', () => {
                const resultado = lexador.mapear(["Verifique (tipo 1 - 's (inglês))."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos[1].literal).toBe("tipo 1 - 's (inglês)");
            });

            it('Qualificador no fim da linha', () => {
                const resultado = lexador.mapear(["Rotina para que se pule (alto):", "  Retorne."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos[5].tipo).toBe('QUALIFICADOR');
                expect(resultado.simbolos[6].tipo).toBe('DOIS_PONTOS');
            });

            it('Qualificador não finalizado na mesma linha gera erro', () => {
                const resultado = lexador.mapear(["Pule (alto", "baixo)."]);
                expect(resultado.erros.map(e => e.mensagem)).toContain('Qualificador não finalizado: esperado ")" na mesma linha.');
            });

            it('")" sem "(" gera erro', () => {
                const resultado = lexador.mapear(["Pule alto)."]);
                expect(resultado.erros.map(e => e.mensagem)).toContain('Parêntese ")" sem o "(" correspondente.');
            });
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

        describe('Hífens e barras', () => {
            it('Fazem parte da palavra quando ficam entre letras', () => {
                const resultado = lexador.mapear(["Escreva o código-fonte e a quantidade de twips/pixel e o fluxo de entrada/saída."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos.map(s => s.lexema)).toEqual(
                    ['Escreva', 'o', 'código-fonte', 'e', 'a', 'quantidade', 'de', 'twips/pixel', 'e', 'o', 'fluxo', 'de', 'entrada/saída', '.']);
            });

            it('Continuam sendo sinais com espaços ou números ao redor', () => {
                const resultado = lexador.mapear(["Atribua -1 / 2 - 3/4 para o número."]);
                expect(resultado.erros).toHaveLength(0);
                expect(resultado.simbolos.map(s => s.lexema)).toEqual(['Atribua', '-', '1', '/', '2', '-', '3', '/', '4', 'para', 'o', 'número', '.']);
            });

            it('Não fazem parte da palavra no fim dela', () => {
                const resultado = lexador.mapear(["a fração/ 2 e a fração- 1"]);
                expect(resultado.simbolos.map(s => s.lexema)).toEqual(['a', 'fração', '/', '2', 'e', 'a', 'fração', '-', '1']);
            });
        });

        describe('Símbolos de palavra', () => {
            const lexemas = (linha: string) => {
                const resultado = lexador.mapear([linha]);
                expect(resultado.erros).toEqual([]);
                return resultado.simbolos.map(s => [s.lexema, s.tipo]);
            };

            it('"#" faz parte do nome: "recipiente#" é outro nome', () => {
                expect(lexemas('Um recipiente# é um número.').slice(1, 2)).toEqual([['recipiente#', 'IDENTIFICADOR']]);
            });

            it('"&" forma palavras sozinho ou dentro de outras', () => {
                expect(lexemas('o & comercial e o ponto&vírgula').map(([lexema]) => lexema))
                    .toEqual(['o', '&', 'comercial', 'e', 'o', 'ponto&vírgula']);
            });

            it('O apóstrofo faz de uma palavra da linguagem um nome: "o \'A\' maiúsculo"', () => {
                expect(lexemas("o 'A' maiúsculo")).toEqual([['o', 'ARTIGOS_DEFINIDOS'], ["'A'", 'IDENTIFICADOR'], ['maiúsculo', 'IDENTIFICADOR']]);
                expect(lexemas("o 'número um'").map(([lexema]) => lexema)).toEqual(['o', "'número", "um'"]);
            });

            it('Aceita letras de outros alfabetos', () => {
                expect(lexemas('o Ñ maiúsculo e o œ e o ƒ').map(([lexema]) => lexema)).toEqual(['o', 'Ñ', 'maiúsculo', 'e', 'o', 'œ', 'e', 'o', 'ƒ']);
            });

            it('"+" no fim ou no meio de uma palavra faz parte dela, mas não entre números', () => {
                expect(lexemas('Inicialize gdi+.').map(([lexema]) => lexema)).toEqual(['Inicialize', 'gdi+', '.']);
                expect(lexemas('Delete+Enter').map(([lexema]) => lexema)).toEqual(['Delete+Enter']);
                expect(lexemas('3+1/2').map(([lexema]) => lexema)).toEqual(['3+1/2']);
            });

            it('Uma letra seguida de "/" e espaço é uma abreviação: "s/", "c/"', () => {
                expect(lexemas('o nome s/ extensão').map(([lexema]) => lexema)).toEqual(['o', 'nome', 's/', 'extensão']);
                expect(lexemas('compatível c/ o DOS').map(([lexema]) => lexema)).toEqual(['compatível', 'c/', 'o', 'DOS']);
                expect(lexemas('o x / 2').map(([lexema]) => lexema)).toEqual(['o', 'x', '/', '2']);
                expect(lexemas('o x/2').map(([lexema]) => lexema)).toEqual(['o', 'x', '/', '2']);
            });
        });
    });    
});
