import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { AcessoPossessivo } from "../fontes/construtos/acesso-possessivo";
import { ReferenciaContexto } from "../fontes/construtos/referencia-contexto";
import { Axioma } from "../fontes/declaracoes/axioma";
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
    });
});
