import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { AcessoPossessivo } from "../../fontes/construtos/acesso-possessivo";
import { ReferenciaContexto } from "../../fontes/construtos/referencia-contexto";
import { Binario } from "../../fontes/construtos/binario";
import { Unario } from "../../fontes/construtos/unario";
import { Axioma } from "../../fontes/declaracoes/axioma";
import { OperacaoAritmetica } from "../../fontes/declaracoes/operacao-aritmetica";
import { Itere, Pare, Reitere, Retorne } from "../../fontes/declaracoes/controle-fluxo";
import { Se } from "../../fontes/declaracoes/se";
import { Estrutura } from "../../fontes/declaracoes/estrutura";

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
            function analisarSe(codigo: string | string[]): any {
                const linhas = Array.isArray(codigo) ? codigo : [codigo];
                const resultado = avaliadorSintatico.analisar(lexador.mapear(linhas).simbolos);
                expect(resultado).toHaveLength(1);
                expect(resultado[0]).toBeInstanceOf(Se);
                return resultado[0];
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
                ['o número for menor do que ou igual a 10', 'menorOuIgual', false],
                ['o número for maior que ou igual a 10', 'maiorOuIgual', false],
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

        describe('Aritmética', () => {
            function analisarUma(codigo: string): any {
                const resultado = avaliadorSintatico.analisar(lexador.mapear([codigo]).simbolos);
                expect(resultado).toHaveLength(1);
                return resultado[0];
            }

            it('Expressões são avaliadas da esquerda para a direita, sem precedência', () => {
                // (a altura menos 1) vezes a contagem
                const atribua = analisarUma('Atribua a altura menos 1 vezes a contagem para um número.');
                expect(atribua.valor).toBeInstanceOf(Binario);
                expect(atribua.valor.operador).toBe('vezes');
                expect(atribua.valor.esquerda.operador).toBe('menos');
                expect(atribua.valor.esquerda.esquerda.nome).toBe('altura');
                expect(atribua.valor.direita.nome).toBe('contagem');
            });

            it('"dividido por" e "dividida por"', () => {
                const escreva = analisarUma('Escreva a largura dividida por 2 mais o número dividido por 3.');
                expect(escreva.argumentos[0].operador).toBe('dividido por');
                expect(escreva.argumentos[0].esquerda.operador).toBe('mais');
            });

            it('"mais", "menos" e "vezes" ainda podem fazer parte de nomes', () => {
                const escreva = analisarUma('Escreva a quantidade de vezes.');
                expect(escreva.argumentos[0]).toBeInstanceOf(ReferenciaContexto);
                expect(escreva.argumentos[0].nome).toBe('quantidade de vezes');
            });

            it('Possessivos em expressões', () => {
                const atribua = analisarUma('Atribua a largura desta caixa menos a margem desta caixa para um número.');
                expect(atribua.valor.esquerda).toBeInstanceOf(AcessoPossessivo);
                expect(atribua.valor.direita).toBeInstanceOf(AcessoPossessivo);
            });

            it('Sinal negativo: "-1" e "- o número"', () => {
                const escreva = analisarUma('Escreva -1 menos - o número.');
                expect(escreva.argumentos[0].esquerda).toBeInstanceOf(Unario);
                expect(escreva.argumentos[0].direita).toBeInstanceOf(Unario);
                expect(escreva.argumentos[0].direita.operando.nome).toBe('número');
            });

            it('Expressões em condições', () => {
                const se = analisarUma('Se o número mais 1 for maior do que o total vezes 2, retorne.');
                expect(se.condicao.esquerda).toBeInstanceOf(Binario);
                expect(se.condicao.direita).toBeInstanceOf(Binario);
            });

            it.each([
                ['Adicione 1 para o contador.', 'adicione', 'contador'],
                ['Adicione o número vezes 2 para a largura desta caixa.', 'adicione', 'largura'],
                ['Subtraia 1 desde o contador.', 'subtraia', 'contador'],
                ['Multiplique o número por 10.', 'multiplique', 'número'],
                ['Multiplique a fração pela segunda fração.', 'multiplique', 'fração'],
                ['Divida a largura por 2.', 'divida', 'largura'],
                ['Divida o numerador desta fração pelo denominador desta fração.', 'divida', 'numerador'],
            ])('"%s"', (codigo, verbo, alvo) => {
                const operacao = analisarUma(codigo);
                expect(operacao).toBeInstanceOf(OperacaoAritmetica);
                expect(operacao.verbo).toBe(verbo);
                expect(operacao.alvo.nome ?? operacao.alvo.campo).toBe(alvo);
            });

            it('"pela segunda fração" usa a contração como artigo', () => {
                const operacao = analisarUma('Multiplique a fração pela segunda fração.');
                expect(operacao.operando.referenciaConceito.lexema).toBe('pela');
                expect(operacao.operando.nome).toBe('segunda fração');
            });

            it.each([
                ['Adicione 1 o contador.', /"para", "ao" ou "à"/],
                ['Subtraia 1 para o contador.', /"desde"/],
                ['Multiplique o número 10.', /"por"/],
                ['Divida 10 por 2.', /conceito que recebe o resultado/],
                ['Adicione 1 para 2.', /artigo após "para"/],
            ])('"%s" lança erro', (codigo, mensagem) => {
                const simbolos = lexador.mapear([codigo]).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(mensagem);
            });

            it('Comandos aritméticos são permitidos no corpo de um "Se"', () => {
                const se = analisarUma('Se o contador for 0, adicione 1 para o contador; multiplique o contador por 2.');
                expect(se.corpo).toHaveLength(2);
            });
        });

        describe('Destinos com "ao" e "à"', () => {
            function analisarUma(codigo: string): any {
                const resultado = avaliadorSintatico.analisar(lexador.mapear([codigo]).simbolos);
                expect(resultado).toHaveLength(1);
                return resultado[0];
            }

            it.each([
                ['Atribua 1 ao número.', 'ao', 'número'],
                ['Atribua 1 à contagem.', 'à', 'contagem'],
                ['Atribua 1 aos twips.', 'aos', 'twips'],
                ['Atribua 1 às margens.', 'às', 'margens'],
                ['Atribua o segundo número ao número.', 'ao', 'número'],
            ])('"%s"', (codigo, contracao, nome) => {
                const atribua = analisarUma(codigo);
                expect(atribua.conceitoAlvo).toBeInstanceOf(ReferenciaContexto);
                expect(atribua.conceitoAlvo.referenciaConceito.lexema.toLowerCase()).toBe(contracao);
                expect(atribua.conceitoAlvo.nome).toBe(nome);
            });

            it('O valor termina antes da contração: "o segundo número" e não "o segundo número ao"', () => {
                const atribua = analisarUma('Atribua o segundo número ao número.');
                expect(atribua.valor.nome).toBe('segundo número');
            });

            it('Possessivos depois de "à"', () => {
                const atribua = analisarUma('Atribua a coordenada X1 desta caixa à coordenada X desta localização.');
                expect(atribua.conceitoAlvo).toBeInstanceOf(AcessoPossessivo);
                expect(atribua.conceitoAlvo.campo).toBe('coordenada x');
                expect(atribua.conceitoAlvo.dono.nome).toBe('localização');
            });

            it('Linhas da biblioteca padrão original', () => {
                const resultado = avaliadorSintatico.analisar(lexador.mapear([
                    'Atribua o caractere final deste subtexto mais 1 ao caractere final deste subtexto.',
                    'Atribua os graus vezes 3600 dividido por 3840 ao pontos osmosianos.',
                    'Atribua a coordenada Y2 desta caixa menos os twips à coordenada Y desta localização final desta linha reta.',
                ]).simbolos) as any[];
                expect(resultado).toHaveLength(3);
                expect(resultado[0].valor).toBeInstanceOf(Binario);
                expect(resultado[0].conceitoAlvo.campo).toBe('caractere final');
                expect(resultado[1].conceitoAlvo.nome).toBe('pontos osmosianos');
                expect(resultado[2].conceitoAlvo.dono.campo).toBe('localização final');
                expect(resultado[2].conceitoAlvo.dono.dono.nome).toBe('linha reta');
            });

            it('"Adicione 1 ao contador." e "Adicione 2 à largura desta caixa."', () => {
                const contador = analisarUma('Adicione 1 ao contador.');
                expect(contador.alvo.nome).toBe('contador');
                const largura = analisarUma('Adicione 2 à largura desta caixa.');
                expect(largura.alvo).toBeInstanceOf(AcessoPossessivo);
            });

            it('Contração sem nome lança erro', () => {
                const simbolos = lexador.mapear(['Atribua 1 ao.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/Esperado um nome após "ao"/);
            });

            it('Outra contração no lugar de "para" lança erro', () => {
                const simbolos = lexador.mapear(['Atribua 1 pelo número.']).simbolos;
                expect(() => avaliadorSintatico.analisar(simbolos)).toThrow(/"para", "ao" ou "à"/);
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
