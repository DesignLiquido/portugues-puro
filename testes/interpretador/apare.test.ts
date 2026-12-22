import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Apare } from "../../fontes/declaracoes/apare";
import { RemovaAspas } from "../../fontes/declaracoes/remova-aspas";
import { Cite } from "../../fontes/declaracoes/cite";
import { Remova } from "../../fontes/declaracoes/listas";
import { Chamada } from "../../fontes/declaracoes/chamada";

describe('Aparar textos', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;
    let interpretador: Interpretador;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
        interpretador = new Interpretador();
    });

    function analisar(linhas: string[]): any[] {
        const resultadoLexador = lexador.mapear(linhas);
        expect(resultadoLexador.erros).toHaveLength(0);
        return avaliadorSintatico.analisar(resultadoLexador.simbolos);
    }

    async function executar(linhas: string[]): Promise<string[]> {
        const saidas: string[] = [];
        interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
        await interpretador.interpretar(analisar(linhas));
        return saidas;
    }

    function mensagemDeErro(): string {
        expect(interpretador.erros.length).toBeGreaterThan(0);
        return interpretador.erros[0].erroInterno.message;
    }

    describe('Análise', () => {
        it.each([
            ['Elimine os resíduos na string.', 'ambos', undefined, 'string'],
            ['Elimine os resíduos em uma string.', 'ambos', undefined, 'string'],
            ['Elimine os resíduos no nome do arquivo.', 'ambos', undefined, 'nome do arquivo'],
            ['Elimine os resíduos dessa string.', 'ambos', undefined, 'string'],
            ['Remova os caracteres ignoráveis no início desde a string.', 'início', undefined, 'string'],
            ['Remova inicial noise desde a string.', 'início', undefined, 'string'],
            ['Remova ruído inicial desde o texto.', 'início', undefined, 'texto'],
            ['Remova o ruído inicial desde o texto.', 'início', undefined, 'texto'],
            ['Remova algum caractere ignorável final desde a string.', 'final', undefined, 'string'],
            ['Remova os caracteres ignoráveis no final dessa string.', 'final', undefined, 'string'],
            ['Remova o primeiro caractere desde a string.', 'início', 1, 'string'],
            ['Remova o último caractere desde o texto pesquisado.', 'final', 1, 'texto pesquisado'],
            ['Remova os dois últimos caracteres desde a string.', 'final', 2, 'string'],
            ['Remova os dois primeiros caracteres da string.', 'início', 2, 'string'],
        ])('"%s"', (frase, lado, quantidade, alvo) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(Apare);
            expect(declaracao.lado).toBe(lado);
            expect(declaracao.quantidade?.valor).toBe(quantidade);
            expect(declaracao.alvo.nome).toBe(alvo);
        });

        it('"Remova os caracteres iniciais/finais" lê a quantidade após "usando"', () => {
            const [iniciais, finais] = analisar([
                'Remova os caracteres iniciais desde a string usando 3.',
                'Remova os bytes finais desde o resultado usando o comprimento menos 1.',
            ]);
            expect(iniciais.lado).toBe('início');
            expect(iniciais.quantidade.valor).toBe(3);
            expect(finais.lado).toBe('final');
            expect(finais.alvo.nome).toBe('resultado');
        });

        it('Os demais "Remova" continuam removendo itens de listas', () => {
            const [declaracao] = analisar(['Remova o último vértice desde os vértices.']);
            expect(declaracao).toBeInstanceOf(Remova);
        });

        it('Uma rotina do usuário com o mesmo verbo tem precedência', () => {
            const declaracoes = analisar([
                'Rotina para que se elimine os resíduos em uma caixa:',
                '  Escreva "caixa".',
                'Elimine os resíduos na caixa.',
                'Elimine os resíduos na string.',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            // "na string" também corresponde a "em uma caixa": o comando nativo fica como alternativa.
            expect(declaracoes[2]).toBeInstanceOf(Chamada);
            expect(declaracoes[2].alternativa).toBeInstanceOf(Apare);
        });

        it('Com um texto, o comando nativo é executado no lugar da rotina', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com um número denominado largura.',
                'Rotina para que se elimine os resíduos em uma caixa:',
                '  Escreva "caixa".',
                'Atribua " a " para uma string.',
                'Elimine os resíduos na string.',
                'Escreva "[" junto com a string junto com "]".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[a]']);
        });

        it.each([
            ['Remova os caracteres iniciais desde a string.', /Esperado "usando" e quantos caracteres remover/],
            ['Remova o primeiro caractere.', /Esperado "desde" e o texto após "o primeiro caractere"/],
            ['Elimine os resíduos.', /Esperado o texto após "os resíduos"/],
            ['Elimine a string.', /nenhuma rotina corresponde/],
        ])('"%s"', (frase, mensagem) => {
            expect(() => analisar([frase])).toThrow(mensagem);
        });
    });

    describe('Execução', () => {
        it('Remove os caracteres ignoráveis das pontas', async () => {
            const saidas = await executar([
                'Atribua "  \t olá mundo \u00a0 " para uma string.', // Tabulação e espaço rígido.
                'Atribua a string para uma segunda string.',
                'Atribua a string para uma terceira string.',
                'Elimine os resíduos na string.',
                'Remova os caracteres ignoráveis no início desde a segunda string.',
                'Remova algum caractere ignorável final desde a terceira string.',
                'Escreva "[" junto com a string junto com "]".',
                'Escreva a quantidade de caracteres desta segunda string.',
                'Escreva a quantidade de caracteres desta terceira string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[olá mundo]', '12', '13']);
        });

        it('Um texto só de espaços fica vazio', async () => {
            const saidas = await executar([
                'Atribua "   " para uma string.',
                'Elimine os resíduos na string.',
                'Se a string estiver em branco, escreva "vazia".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['vazia']);
        });

        it('Remove caracteres das pontas', async () => {
            const saidas = await executar([
                'Atribua "(abcdef)" para uma string.',
                'Remova o primeiro caractere desde a string.',
                'Remova o último caractere desde a string.',
                'Escreva a string.',
                'Remova os caracteres iniciais desde a string usando 2.',
                'Escreva a string.',
                'Remova os dois últimos caracteres desde a string.',
                'Escreva a string.',
                'Atribua "abc" para um texto.',
                'Remova os caracteres finais desde o texto usando 10.',
                'Escreva "[" junto com o texto junto com "]".',
                'Remova o primeiro caractere desde o texto.',
                'Escreva "[" junto com o texto junto com "]".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['abcdef', 'cdef', 'cd', '[]', '[]']);
        });

        it('Altera campos de estruturas e textos recebidos por rotinas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada valor.',
                'Atribua "  42  " para o valor desta ficha.',
                'Elimine os resíduos no valor desta ficha.',
                'Escreva "[" junto com o valor desta ficha junto com "]".',
                'Rotina para que se corte uma string:',
                '  Remova o último caractere desde a string.',
                'Atribua "abc;" para uma linha.',
                'Corte a linha.',
                'Escreva a linha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[42]', 'abc']);
        });

        it.each([
            ['Atribua 5 para um número.', 'Elimine os resíduos no número.', '"número" não é um texto, então não é possível remover caracteres dele.'],
            ['Atribua "abc" para uma string.', 'Remova os caracteres iniciais desde a string usando 1.5.', 'A quantidade de caracteres a remover precisa ser um número inteiro e não negativo, como 2, e "1.5" não é.'],
        ])('"%s %s"', async (preparo, frase, mensagem) => {
            await executar([preparo, frase]);
            expect(mensagemDeErro()).toBe(mensagem);
        });
    });

    describe('Remova as aspas', () => {
        it.each([
            ['Remova as aspas da string.', 'string'],
            ['Remova as aspas dessa string.', 'string'],
            ['Remova as aspas de uma string.', 'string'],
            ['Remova as aspas desde o valor literal.', 'valor literal'],
        ])('"%s"', (frase, alvo) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(RemovaAspas);
            expect(declaracao.alvo.nome).toBe(alvo);
        });

        it('Campos de estruturas são aceitos como alvo', () => {
            const [declaracao] = analisar(['Remova as aspas desses dados deste valor literal.']);
            expect(declaracao.alvo.campo).toBe('dados');
        });

        it.each([
            ['"abc"', 'abc'],
            ['"diga ""olá"""', 'diga "olá"'],
            ['""', ''],
            ['"', ''],
            ['abc', 'abc'], // Sem aspas no início, o texto fica como está.
            ['', ''],
            ['"abc', 'ab'], // Como na biblioteca original, o último caractere é tido como as aspas de fechamento.
        ])('%s fica %s', async (citado, esperado) => {
            const literal = '"' + citado.split('"').join('""') + '"';
            const saidas = await executar([
                `Atribua ${literal} para uma string.`,
                'Remova as aspas da string.',
                'Escreva "[" junto com a string junto com "]".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([`[${esperado}]`]);
        });

        it('Altera campos de estruturas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada valor.',
                'Atribua """42""" para o valor desta ficha.',
                'Remova as aspas do valor desta ficha.',
                'Escreva o valor desta ficha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['42']);
        });

        it('Exige de que texto remover as aspas', () => {
            expect(() => analisar(['Remova as aspas.'])).toThrow(/Esperado de que texto remover as aspas/);
        });

        it('Exige um texto', async () => {
            await executar(['Atribua 5 para um número.', 'Remova as aspas do número.']);
            expect(mensagemDeErro()).toBe('"número" não é um texto, então não é possível remover suas aspas.');
        });
    });

    describe('Cite', () => {
        it('"Cite a string."', () => {
            const [declaracao] = analisar(['Cite a string.']);
            expect(declaracao).toBeInstanceOf(Cite);
            expect(declaracao.alvo.nome).toBe('string');
        });

        it('Campos de estruturas são aceitos como alvo', () => {
            const [declaracao] = analisar(['Cite o valor desta ficha.']);
            expect(declaracao.alvo.campo).toBe('valor');
        });

        it.each([
            ['abc', '"abc"'],
            ['diga "olá"', '"diga ""olá"""'],
            ['', '""'],
            ['"', '""""'],
        ])('%s fica %s', async (texto, esperado) => {
            const literal = '"' + texto.split('"').join('""') + '"';
            const saidas = await executar([
                `Atribua ${literal} para uma string.`,
                'Cite a string.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });

        it('"Remova as aspas" desfaz a citação', async () => {
            const saidas = await executar([
                'Atribua "a ""b"" c" para uma string.',
                'Cite a string.',
                'Cite a string.',
                'Remova as aspas da string.',
                'Remova as aspas da string.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['a "b" c']);
        });

        it('Altera campos de estruturas e textos recebidos por rotinas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada valor.',
                'Atribua "42" para o valor desta ficha.',
                'Cite o valor desta ficha.',
                'Escreva o valor desta ficha.',
                'Rotina para que se prepare uma string:',
                '  Cite a string.',
                'Atribua "x" para um nome.',
                'Prepare o nome.',
                'Escreva o nome.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['"42"', '"x"']);
        });

        it('Uma rotina do usuário com o mesmo verbo tem precedência', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com um número denominado largura.',
                'Rotina para que se cite uma caixa:',
                '  Escreva "caixa".',
                'Cite uma caixa.',
                'Atribua "a" para uma string.',
                'Cite a string.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['caixa', '"a"']);
        });

        it('Exige o texto a citar', () => {
            expect(() => analisar(['Cite.'])).toThrow(/Esperado o texto a citar após "Cite"/);
        });

        it('Exige um texto', async () => {
            await executar(['Atribua 5 para um número.', 'Cite o número.']);
            expect(mensagemDeErro()).toBe('"número" não é um texto, então não é possível citá-lo.');
        });
    });

    describe('Remova alguma barra invertida final', () => {
        it.each([
            ['Remova alguma barra invertida final desde o endereço completo.', '\\', 'endereço completo'],
            ['Remova alguma quebra de linha final desde a string.', '\n', 'string'],
            ['Remova algum retorno de carro final desde a string.', '\r', 'string'],
            ['Remova alguma barra invertida final dessa string.', '\\', 'string'],
        ])('"%s"', (frase, caractere, alvo) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(Apare);
            expect(declaracao.lado).toBe('final');
            expect(declaracao.caractere).toBe(caractere);
            expect(declaracao.alvo.nome).toBe(alvo);
        });

        it.each([
            ['c:\\pasta\\', 'c:\\pasta'],
            ['c:\\pasta\\\\', 'c:\\pasta\\'], // Remove só uma, como na biblioteca original.
            ['c:\\pasta', 'c:\\pasta'],
            ['\\', ''],
            ['', ''],
        ])('%s fica %s', async (endereco, esperado) => {
            const saidas = await executar([
                `Atribua "${endereco}" para um endereço completo.`,
                'Remova alguma barra invertida final desde o endereço completo.',
                'Escreva "[" junto com o endereço completo junto com "]".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([`[${esperado}]`]);
        });

        it('Altera campos de estruturas', async () => {
            const saidas = await executar([
                'Uma listagem é uma estrutura com uma string denominada designador.',
                'Atribua "c:\\dados\\" para o designador desta listagem.',
                'Remova alguma barra invertida final desde o designador desta listagem.',
                'Escreva o designador desta listagem.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['c:\\dados']);
        });

        it('Exige um texto', async () => {
            await executar(['Atribua 5 para um número.', 'Remova alguma barra invertida final desde o número.']);
            expect(mensagemDeErro()).toBe('"número" não é um texto, então não é possível remover caracteres dele.');
        });
    });
});
