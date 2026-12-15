import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { AcessoPossessivo } from "../fontes/construtos/acesso-possessivo";
import { ReferenciaContexto } from "../fontes/construtos/referencia-contexto";
import { Axioma } from "../fontes/declaracoes/axioma";
import { Itere, Pare, Reitere, Retorne } from "../fontes/declaracoes/controle-fluxo";
import { Se } from "../fontes/declaracoes/se";
import { Estrutura } from "../fontes/declaracoes/estrutura";

describe('Avaliador Sintático', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
    });

    describe('analisar()', () => {
        it('"Uma contagem é um número."', () => {
            const resultadoLexador = lexador.mapear(["Uma contagem é um número."]);
            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(1);
        });

        it('"Escreva "123"."', () => {
            const resultadoLexador = lexador.mapear(['Escreva "123".']);
            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(1);
        });

        it('"Atribua "123" para um texto. Escreva o texto."', () => {
            const resultadoLexador = lexador.mapear(['Atribua "123" para um texto.', 'Escreva o texto.']);
            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(2);
        });

        it('"Atribua 1 para um número. Atribua o número para uma contagem."', () => {
            const resultadoLexador = lexador.mapear(['Atribua 1 para um número.', 'Atribua o número para uma contagem.']);
            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(2);
        });

        it('"Atribua $4D2 para um número hexadecimal."', () => {
            const resultadoLexador = lexador.mapear(["Atribua $4D2 para um número hexadecimal."]);
            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(1);
        });

        it('"Atribua $4D2 para um número hexadecimal. Converta o número hexadecimal para um número decimal. Escreva o número decimal."', () => {
            const resultadoLexador = lexador.mapear([
                'Atribua $4D2 para um número hexadecimal.', 
                'Converta o número hexadecimal para um número decimal.',
                'Escreva o número decimal.'
            ]);

            const resultado = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toBeTruthy();
            expect(resultado).toHaveLength(3);
        });

        it('"Atribua 1 para um número. Atribua 2 para o número." aceita artigo definido após "para"', () => {
            const resultadoLexador = lexador.mapear(['Atribua 1 para um número.', 'Atribua 2 para o número.']);
            const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toHaveLength(2);
            expect(resultado[1].conceitoAlvo.referenciaConceito.lexema).toBe('o');
        });

        it('"Atribua o número para o total." aceita artigo definido após "para" em reatribuição', () => {
            const resultadoLexador = lexador.mapear(['Atribua 1 para um número.', 'Atribua o número para o total.']);
            const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toHaveLength(2);
            expect(resultado[1].conceitoAlvo.referenciaConceito.lexema).toBe('o');
            expect(resultado[1].conceitoAlvo.nome).toBe('total');
        });

        it('"Escreva o número decimal." mantém o qualificador como parte do nome', () => {
            const resultadoLexador = lexador.mapear(['Escreva o número decimal.']);
            const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
            expect(resultado).toHaveLength(1);
            expect(resultado[0].argumentos[0].nome).toBe('número decimal');
        });

        it('Declaração não reconhecida lança erro em vez de entrar em laço infinito', () => {
            const resultadoLexador = lexador.mapear(['Repita.']);
            expect(() => avaliadorSintatico.analisar(resultadoLexador.simbolos)).toThrow(/Declaração não reconhecida/);
            expect(avaliadorSintatico.erros).toHaveLength(1);
        });

        it('"Atribua" seguido de símbolo inesperado lança erro', () => {
            const resultadoLexador = lexador.mapear(['Atribua para um número.']);
            expect(() => avaliadorSintatico.analisar(resultadoLexador.simbolos)).toThrow(/após "Atribua"/);
        });

        describe('Nomes compostos', () => {
            it('"Uma caixa de texto é uma lista estruturada."', () => {
                const resultadoLexador = lexador.mapear(['Uma caixa de texto é uma lista estruturada.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado[0]).toBeInstanceOf(Axioma);
                expect(resultado[0].nome).toBe('caixa de texto');
                expect(resultado[0].nomeBase).toBe('lista estruturada');
            });

            it('"Atribua "João" para uma string denominada nome."', () => {
                const resultadoLexador = lexador.mapear(['Atribua "João" para uma string denominada nome.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado[0].conceitoAlvo).toBeInstanceOf(ReferenciaContexto);
                expect(resultado[0].conceitoAlvo.nome).toBe('nome');
                expect(resultado[0].conceitoAlvo.tipoDeclarado).toBe('string');
            });
        });

        describe('Estruturas', () => {
            it('Campos separados por vírgula e "e", em várias linhas', () => {
                const resultadoLexador = lexador.mapear([
                    'Uma zona é uma estrutura com',
                    '  Um endereço base,',
                    '  Uma quantidade de caracteres e',
                    '  Um tamanho.'
                ]);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado).toHaveLength(1);
                expect(resultado[0]).toBeInstanceOf(Estrutura);
                expect(resultado[0].nome).toBe('zona');
                expect(resultado[0].nomeBase).toBe('estrutura');
                expect(resultado[0].campos.map((c: any) => c.nome)).toEqual([
                    'endereço base', 'quantidade de caracteres', 'tamanho'
                ]);
            });

            it('Campos com "denominado(a)" e com quantidade', () => {
                const resultadoLexador = lexador.mapear([
                    'Um cabeçalho é uma estrutura com',
                    '  Uma word denominada assinatura,',
                    '  8 bytes denominados reservados, e',
                    '  Um número denominado deslocamento.'
                ]);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado[0].campos).toEqual([
                    { nome: 'assinatura', tipo: 'word', quantidade: undefined },
                    { nome: 'reservados', tipo: 'bytes', quantidade: 8 },
                    { nome: 'deslocamento', tipo: 'número', quantidade: undefined },
                ]);
            });

            it('Estrutura derivada de outro tipo: "Uma função é uma lista com um nome e um endereço."', () => {
                const resultadoLexador = lexador.mapear(['Uma função é uma lista com um nome e um endereço.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado[0]).toBeInstanceOf(Estrutura);
                expect(resultado[0].nomeBase).toBe('lista');
                expect(resultado[0].campos).toHaveLength(2);
            });

            it('"estrutura" sem campos lança erro', () => {
                const resultadoLexador = lexador.mapear(['Uma caixa é uma estrutura.']);
                expect(() => avaliadorSintatico.analisar(resultadoLexador.simbolos)).toThrow(/"com"/);
            });
        });

        describe('Possessivos', () => {
            it('"Escreva a coordenada X desta caixa."', () => {
                const resultadoLexador = lexador.mapear(['Escreva a coordenada X desta caixa.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                const acesso = resultado[0].argumentos[0];
                expect(acesso).toBeInstanceOf(AcessoPossessivo);
                expect(acesso.campo).toBe('coordenada x');
                expect(acesso.dono).toBeInstanceOf(ReferenciaContexto);
                expect(acesso.dono.nome).toBe('caixa');
            });

            it('Possessivos encadeados: "o cursor da coluna desta seleção desta caixa de texto"', () => {
                const resultadoLexador = lexador.mapear(['Escreva o cursor da coluna desta seleção desta caixa de texto.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                const acesso = resultado[0].argumentos[0];
                expect(acesso.campo).toBe('cursor da coluna');
                expect(acesso.dono).toBeInstanceOf(AcessoPossessivo);
                expect(acesso.dono.campo).toBe('seleção');
                expect(acesso.dono.dono).toBeInstanceOf(ReferenciaContexto);
                expect(acesso.dono.dono.nome).toBe('caixa de texto');
            });

            it('Possessivo como valor e como alvo de "Atribua"', () => {
                const resultadoLexador = lexador.mapear(['Atribua a largura desta caixa para a altura deste retângulo.']);
                const resultado: any[] = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                expect(resultado[0].valor).toBeInstanceOf(AcessoPossessivo);
                expect(resultado[0].conceitoAlvo).toBeInstanceOf(AcessoPossessivo);
                expect(resultado[0].conceitoAlvo.dono.nome).toBe('retângulo');
            });

            it('Possessivo sem nome do dono lança erro', () => {
                const resultadoLexador = lexador.mapear(['Escreva a largura desta.']);
                expect(() => avaliadorSintatico.analisar(resultadoLexador.simbolos)).toThrow(/após possessivo/);
            });
        });

        describe('Se', () => {
            function analisarSe(codigo: string | string[]): Se {
                const linhas = Array.isArray(codigo) ? codigo : [codigo];
                const resultado = avaliadorSintatico.analisar(lexador.mapear(linhas).simbolos);
                expect(resultado).toHaveLength(1);
                expect(resultado[0]).toBeInstanceOf(Se);
                return resultado[0] as Se;
            }

            it('Na mesma linha: "Se o número for 0, retorne."', () => {
                const se = analisarSe('Se o número for 0, retorne.');
                expect(se.condicao.operador).toBe('igual');
                expect(se.condicao.negada).toBe(false);
                expect((se.condicao.esquerda as any).nome).toBe('número');
                expect((se.condicao.direita as any).valor).toBe(0);
                expect(se.corpo).toHaveLength(1);
                expect(se.corpo[0]).toBeInstanceOf(Retorne);
            });

            it('Em várias linhas, com declarações separadas por ";"', () => {
                const se = analisarSe([
                    'Se o número for menor do que o segundo número,',
                    '  Atribua o segundo número para o número;',
                    '  Escreva o número;',
                    '  Retorne.'
                ]);
                expect(se.condicao.operador).toBe('menor');
                expect((se.condicao.direita as any).nome).toBe('segundo número');
                expect(se.corpo).toHaveLength(3);
            });

            it('O corpo termina no primeiro ponto final', () => {
                const resultado = avaliadorSintatico.analisar(lexador.mapear([
                    'Se o texto for "a", escreva "1"; escreva "2".',
                    'Escreva "3".'
                ]).simbolos);
                expect(resultado).toHaveLength(2);
                expect((resultado[0] as Se).corpo).toHaveLength(2);
            });

            it.each([
                ['o número for 0', 'igual', false],
                ['o número não for 0', 'igual', true],
                ['o número for igual a 0', 'igual', false],
                ['o número for igual ao segundo número', 'igual', false],
                ['o número for diferente de 0', 'diferente', false],
                ['o número for diferente do segundo número', 'diferente', false],
                ['o número for menor do que 10', 'menor', false],
                ['o número for menor que 10', 'menor', false],
                ['o número for maior do que 10', 'maior', false],
                ['o número for menor ou igual a 10', 'menorOuIgual', false],
                ['o número for maior ou igual a 10', 'maiorOuIgual', false],
                ['o número estiver entre 1 e 10', 'entre', false],
                ['o número estiver entre o mínimo e o máximo', 'entre', false],
                ['o texto estiver em branco', 'vazio', false],
                ['o texto não estiver em branco', 'vazio', true],
                ['a lista estiver vazia', 'vazio', false],
                ['a caixa for inexistente', 'inexistente', false],
                ['a caixa não for inexistente', 'inexistente', true],
                ['o sinalizador estiver ativo', 'ativo', false],
                ['o sinalizador estiver inativo', 'inativo', false],
                ['o sinalizador for sim', 'igual', false],
                ['a largura desta caixa for maior do que a altura desta caixa', 'maior', false],
            ])('"Se %s, retorne."', (condicao, operador, negada) => {
                const se = analisarSe(`Se ${condicao}, retorne.`);
                expect(se.condicao.operador).toBe(operador);
                expect(se.condicao.negada).toBe(negada);
            });

            it('"entre" separa os limites na conjunção "e"', () => {
                const se = analisarSe('Se o número estiver entre o mínimo e o máximo, retorne.');
                expect((se.condicao.direita as any).nome).toBe('mínimo');
                expect((se.condicao.direitaFinal as any).nome).toBe('máximo');
            });

            it('"sim" e "não" são valores lógicos', () => {
                const se = analisarSe('Se o sinalizador for não, retorne.');
                expect((se.condicao.direita as any).valor).toBe(false);
            });

            it('Sem vírgula após a condição lança erro', () => {
                const simbolos = lexador.mapear(['Se o número for 0 retorne.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/","/);
            });

            it('Sem verbo na condição lança erro', () => {
                const simbolos = lexador.mapear(['Se o número, retorne.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/verbo/);
            });

            it('Condição dentro de condição lança erro', () => {
                const simbolos = lexador.mapear(['Se o número for 0, se o texto for "a", retorne.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/não pode conter outra condição/);
            });

            it('"Itere" dentro de condição lança erro', () => {
                const simbolos = lexador.mapear(['Se o número for 0, itere.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/não pode ser usado dentro de uma condição/);
            });

            it('Corpo sem ponto final lança erro', () => {
                const simbolos = lexador.mapear(['Se o número for 0, retorne;']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/encerrar o "Se"/);
            });
        });

        describe('Repetições', () => {
            it('"Itere.", "Reitere.", "Pare." e "Retorne."', () => {
                const resultado = avaliadorSintatico.analisar(lexador.mapear([
                    'Itere.', 'Se o texto for "c", pare.', 'Reitere.', 'Retorne.'
                ]).simbolos);
                expect(resultado[0]).toBeInstanceOf(Itere);
                expect((resultado[1] as Se).corpo[0]).toBeInstanceOf(Pare);
                expect(resultado[2]).toBeInstanceOf(Reitere);
                expect(resultado[3]).toBeInstanceOf(Retorne);
            });
        });
    });
});
