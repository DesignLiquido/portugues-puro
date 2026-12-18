import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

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

            it('Campo inexistente com "e" sem artigo sugere o artigo', async () => {
                await executar([
                    'Uma cor é uma estrutura com uma matiz e uma saturação e uma tonalidade.',
                    'Escreva a saturação desta cor e tonalidade desta cor.',
                ]);
                expect(interpretador.erros[0].erroInterno.message).toBe(
                    '"cor" não possui o campo "cor e tonalidade". ' +
                    'Se o "e" separa dois valores, ponha um artigo depois dele: "e a tonalidade" ou "e o tonalidade".'
                );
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

describe('Se e repetições', () => {
            async function executar(linhas: string[]): Promise<string[]> {
                const saidas: string[] = [];
                interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
                const resultadoLexador = lexador.mapear(linhas);
                expect(resultadoLexador.erros).toHaveLength(0);
                const declaracoes = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                await interpretador.interpretar(declaracoes);
                return saidas;
            }

            it('Executa o corpo apenas quando a condição é verdadeira', async () => {
                const saidas = await executar([
                    'Atribua 5 para um número.',
                    'Se o número for 5, escreva "cinco"; escreva "sim".',
                    'Se o número for 6, escreva "seis".',
                    'Escreva "fim".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['cinco', 'sim', 'fim']);
            });

            it.each([
                ['o número for 5', true],
                ['o número não for 5', false],
                ['o número for igual a 5', true],
                ['o número for diferente de 5', false],
                ['o número for menor do que 10', true],
                ['o número for maior do que 10', false],
                ['o número for menor ou igual a 5', true],
                ['o número for maior ou igual a 6', false],
                ['o número estiver entre 1 e 10', true],
                ['o número estiver entre 10 e 1', true],
                ['o número estiver entre 6 e 10', false],
                ['o número for igual ao segundo número', true],
                ['o texto estiver em branco', true],
                ['o nome não estiver em branco', true],
                ['o nome for "Ana"', true],
                ['a coisa for inexistente', true],
                ['o número for inexistente', false],
                ['o sinalizador estiver ativo', true],
                ['o sinalizador estiver inativo', false],
                ['o sinalizador for sim', true],
                ['a largura desta caixa for maior do que a altura desta caixa', true],
                ['a caixa for igual à caixa reserva', true],
            ])('"Se %s" é %s', async (condicao, esperado) => {
                const saidas = await executar([
                    'Uma caixa é uma estrutura com uma largura e uma altura.',
                    'Uma largura é um número.',
                    'Uma altura é um número.',
                    'Atribua 3 para a largura desta caixa.',
                    'Atribua a caixa para uma caixa reserva.',
                    'Atribua 5 para um número.',
                    'Atribua 5 para um segundo número.',
                    'Atribua "Ana" para uma string denominada nome.',
                    'Atribua sim para um sinalizador.',
                    `Se ${condicao}, escreva "sim".`,
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(esperado ? ['sim'] : []);
            });

            it('Itere, Reitere e Pare: "Pare" segue para depois do último "Reitere"', async () => {
                const saidas = await executar([
                    'Atribua "a" para um texto.',
                    'Itere.',
                    '  Escreva o texto.',
                    '  Se o texto for "c", pare.',
                    '  Se o texto for "b", atribua "c" para o texto; reitere.',
                    '  Atribua "b" para o texto.',
                    'Reitere.',
                    'Escreva "fim".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['a', 'b', 'c', 'fim']);
            });

            it('"Reitere" volta para o "Itere" mais próximo antes dele', async () => {
                const saidas = await executar([
                    'Escreva "início".',
                    'Itere.',
                    'Escreva "primeiro laço".',
                    'Pare.',
                    'Reitere.',
                    'Atribua "x" para um texto.',
                    'Itere.',
                    'Escreva o texto.',
                    'Se o texto for "y", pare.',
                    'Atribua "y" para o texto.',
                    'Reitere.',
                    'Escreva "fim".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                // O primeiro "Pare" vai para depois do ÚLTIMO "Reitere", como em Plain English.
                expect(saidas).toEqual(['início', 'primeiro laço', 'fim']);
            });

            it('"Reitere" sem "Itere" volta para o início do programa', async () => {
                const saidas = await executar([
                    'Escreva "volta".',
                    'Se o texto for "b", retorne.',
                    'Atribua "b" para o texto.',
                    'Reitere.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['volta', 'volta']);
            });

            it('"Pare" sem "Reitere" adiante encerra o programa', async () => {
                const saidas = await executar([
                    'Escreva "a".',
                    'Pare.',
                    'Escreva "b".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['a']);
            });

            it('"Retorne" encerra o programa', async () => {
                const saidas = await executar([
                    'Escreva "a".',
                    'Se o texto estiver em branco, retorne.',
                    'Escreva "b".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['a']);
            });

            it('Laço infinito é interrompido pelo limite de repetições', async () => {
                interpretador.limiteRepeticoes = 100;
                const saidas = await executar(['Itere.', 'Reitere.', 'Escreva "nunca".']);
                expect(saidas).toEqual([]);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toMatch(/Limite de 100 repetições/);
            });
        });

describe('Aritmética', () => {
            async function executar(linhas: string[]): Promise<string[]> {
                const saidas: string[] = [];
                interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
                const resultadoLexador = lexador.mapear(linhas);
                expect(resultadoLexador.erros).toHaveLength(0);
                const declaracoes = avaliadorSintatico.analisar(resultadoLexador.simbolos);
                await interpretador.interpretar(declaracoes);
                return saidas;
            }

            it.each([
                ['2 mais 3', '5'],
                ['10 menos 4', '6'],
                ['6 vezes 7', '42'],
                ['20 dividido por 4', '5'],
                ['7 dividido por 2', '3.5'],
                ['10 menos 1 vezes 2', '18'],  // (10 - 1) * 2, da esquerda para a direita
                ['2 mais 3 vezes 4', '20'],    // (2 + 3) * 4
                ['-5 mais 2', '-3'],
                ['- o número', '-8'],
                ['o número vezes o número menos 4', '60'],
            ])('"Escreva %s." escreve %s', async (expressao, esperado) => {
                const saidas = await executar([
                    'Atribua 8 para um número.',
                    `Escreva ${expressao}.`,
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual([esperado]);
            });

            it('Comandos aritméticos alteram o conceito', async () => {
                const saidas = await executar([
                    'Atribua 10 para um número.',
                    'Adicione 5 para o número.',
                    'Escreva o número.',
                    'Subtraia 3 desde o número.',
                    'Escreva o número.',
                    'Multiplique o número por 2.',
                    'Escreva o número.',
                    'Divida o número por 4.',
                    'Escreva o número.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['15', '12', '24', '6']);
            });

            it('Comandos aritméticos em campos de estrutura, com expressões e "pela"', async () => {
                const saidas = await executar([
                    'Uma caixa é uma estrutura com uma largura, uma altura e uma margem.',
                    'Uma largura é um número.',
                    'Uma altura é um número.',
                    'Uma margem é um número.',
                    'Atribua 4 para a altura desta caixa.',
                    'Atribua 2 para a margem desta caixa.',
                    'Adicione a altura desta caixa vezes 3 para a largura desta caixa.',
                    'Divida a largura desta caixa pela margem desta caixa.',
                    'Escreva a largura desta caixa.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['6']);
            });

            it('Conceitos de tipo numérico começam em 0', async () => {
                const saidas = await executar([
                    'Um contador é um número.',
                    'Adicione 1 para o contador.',
                    'Escreva o contador.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['1']);
            });

            it('Contagem com Itere, Reitere e Pare', async () => {
                const saidas = await executar([
                    'Um contador é um número.',
                    'Itere.',
                    '  Adicione 1 para o contador.',
                    '  Se o contador for maior do que 3, pare.',
                    '  Escreva o contador vezes 10.',
                    'Reitere.',
                    'Escreva "fim".',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['10', '20', '30', 'fim']);
            });

            it('Divisão por zero gera erro', async () => {
                await executar(['Atribua 1 para um número.', 'Divida o número por 0.']);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toBe('Divisão por zero.');
            });

            it('Conceito sem valor numérico gera erro com uma dica', async () => {
                await executar(['Adicione 1 para o total.']);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toBe(
                    '"total" não é um número, então não pode ser usado em "adicione". ' +
                    'Atribua um número a "total" antes, ou declare o seu tipo, como em "Um total é um número."'
                );
            });

            it('Texto em aritmética gera erro', async () => {
                await executar(['Atribua "abc" para um texto.', 'Escreva o texto mais 1.']);
                expect(interpretador.erros.length).toBeGreaterThan(0);
                expect(interpretador.erros[0].erroInterno.message).toBe('"texto" não é um número, então não pode ser usado em "mais". Ele é um texto.');
            });
        });

it('Destinos com "ao" e "à"', async () => {
            const saidas: string[] = [];
            interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
            const declaracoes = avaliadorSintatico.analisar(lexador.mapear([
                'Uma caixa é uma estrutura com uma largura e uma altura.',
                'Uma largura é um número.',
                'Uma altura é um número.',
                'Atribua 5 para um número.',
                'Atribua o número vezes 2 ao número.',
                'Atribua o número à largura desta caixa.',
                'Adicione 3 à largura desta caixa.',
                'Adicione 1 ao número.',
                'Escreva o número.',
                'Escreva a largura desta caixa.',
            ]).simbolos);
            await interpretador.interpretar(declaracoes);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['11', '13']);
        });

        it('"Atribua $4D2 para um número hexadecimal."', async () => {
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
