import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Binario } from "../../fontes/construtos/binario";
import { ReferenciaContexto } from "../../fontes/construtos/referencia-contexto";

describe('Concatenação de textos', () => {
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

    const preparacao = [
        'Um nome é uma string.',
        'Um sobrenome é uma string.',
        'Atribua "Ana" para o nome.',
        'Atribua "Lima" para o sobrenome.',
    ];

    describe('Análise', () => {
        it.each([
            'junto com',
            'juntamente com',
            'seguido de',
            'seguida de',
            'acompanhado de',
            'junto de',
        ])('"%s" é um operador de concatenação', (operador) => {
            const [escreva] = analisar([`Escreva o nome ${operador} o sobrenome.`]);
            const expressao = escreva.argumentos[0];
            expect(expressao).toBeInstanceOf(Binario);
            expect(expressao.operador).toBe('junto com');
            expect((expressao.esquerda as ReferenciaContexto).nome).toBe('nome');
            expect((expressao.direita as ReferenciaContexto).nome).toBe('sobrenome');
        });

        it('A contração depois do operador é o artigo da referência seguinte', () => {
            const [escreva] = analisar(['Escreva "Olá, " seguido do nome desta pessoa.']);
            const expressao = escreva.argumentos[0];
            expect(expressao).toBeInstanceOf(Binario);
            expect(expressao.direita.campo).toBe('nome');
            expect(expressao.direita.referenciaConceito.lexema).toBe('do');
        });

        it('Sem um valor depois, "junto" e "seguido" fazem parte de nomes', () => {
            const [atribua] = analisar(['Atribua 1 para o item seguido.']);
            expect(atribua.conceitoAlvo.nome).toBe('item seguido');
        });

        it('Concatenações e operações aritméticas são lidas da esquerda para a direita', () => {
            const [escreva] = analisar(['Escreva 2 mais 3 junto com " itens".']);
            const expressao = escreva.argumentos[0];
            expect(expressao.operador).toBe('junto com');
            expect(expressao.esquerda.operador).toBe('mais');
        });
    });

    describe('Execução', () => {
        it.each([
            ['o nome junto com " " junto com o sobrenome', 'Ana Lima'],
            ['"Olá, " seguido do nome seguido de "!"', 'Olá, Ana!'],
            ['o nome juntamente com " " acompanhado do sobrenome', 'Ana Lima'],
            ['"" junto com ""', ''],
        ])('"Escreva %s." escreve "%s"', async (expressao, esperado) => {
            const saidas = await executar([...preparacao, `Escreva ${expressao}.`]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });

        it('Concatenações podem ser atribuídas e usar campos de estruturas', async () => {
            const saidas = await executar([
                ...preparacao,
                'Uma pessoa é uma estrutura com uma string denominada nome e um número denominado idade.',
                'Atribua o nome junto com " " junto com o sobrenome para o nome desta pessoa.',
                'Atribua 30 para a idade desta pessoa.',
                'Converta a idade desta pessoa para uma string denominada idade textual.',
                'Atribua o nome desta pessoa seguido de ", " seguido da idade textual seguido de " anos" para uma frase.',
                'Escreva a frase.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Ana Lima, 30 anos']);
        });

        it('Concatenações em condições', async () => {
            const saidas = await executar([
                ...preparacao,
                'Se o nome junto com o sobrenome for igual a "AnaLima", escreva "igual".',
                'Se "x" seguido do nome for diferente de "xAna", escreva "diferente".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['igual']);
        });

        it('Concatenações como argumentos de rotinas', async () => {
            const saidas = await executar([
                ...preparacao,
                'Rotina para que se cumprimente uma string:',
                '  Escreva "Olá, " junto com a string junto com "!".',
                'Cumprimente o nome junto com " " junto com o sobrenome.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Olá, Ana Lima!']);
        });

        it('Números são convertidos explicitamente antes de concatenados', async () => {
            const saidas = await executar([
                'Uma contagem é um número.',
                'Atribua 3 para uma contagem.',
                'Adicione 4 à contagem.',
                'Converta a contagem para uma string denominada total.',
                'Escreva "A contagem é " junto com o total junto com ".".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['A contagem é 7.']);
        });

        it.each([
            'converta um número para uma string',
            'atribua um número para uma string',
        ])('Com a rotina "%s", números são concatenados por ela, como no original', async (cabecalho) => {
            const saidas = await executar([
                `Rotina para que se ${cabecalho}:`,
                '  Se o número for 2, atribua "dois" para a string; retorne.',
                '  Atribua "outro" para a string.',
                'Atribua 2 para um número.',
                'Escreva "Itens: " junto com o número junto com " e " junto com 3.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Itens: dois e outro']);
        });

        it('Com a rotina "converta um sinalizador para uma string", sinalizadores são concatenados por ela', async () => {
            const saidas = await executar([
                'Rotina para que se converta um sinalizador para uma string:',
                '  Se o sinalizador for sim, atribua "ligado" para a string; retorne.',
                '  Atribua "desligado" para a string.',
                'Escreva "Estado: " junto com sim.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Estado: ligado']);
        });

        it('Uma linha no estilo da biblioteca original', async () => {
            const saidas = await executar([
                'Uma representação interna é uma string.',
                'Atribua "delimite um número" para a representação interna.',
                'Escreva "A rotina para que se " junto com a representação interna seguido de " não foi localizada.".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['A rotina para que se delimite um número não foi localizada.']);
        });
    });

    describe('Erros', () => {
        it('Estruturas não podem ser concatenadas', async () => {
            await executar([
                'Uma pessoa é uma estrutura com uma string denominada nome.',
                'Escreva "a" junto com a pessoa.',
            ]);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/"pessoa" não pode ser concatenado: é uma estrutura/);
        });

        it('Conceitos sem valor nem tipo não podem ser concatenados', async () => {
            await executar(['Escreva "a" junto com o desconhecido.']);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/"desconhecido" não pode ser concatenado: não tem valor/);
        });

        it.each([
            ['"Itens: " junto com 3', '"3" é um número e não pode ser concatenado: "junto com" só junta textos.'],
            ['2 mais 3 junto com " itens"', 'é um número e não pode ser concatenado'],
            ['"Pronto: " junto com sim', '"sim" é um sinalizador e não pode ser concatenado'],
        ])('Como no original, "junto com" não converte números nem sinalizadores: "Escreva %s."', async (expressao, mensagem) => {
            await executar([`Escreva ${expressao}.`]);
            expect(interpretador.erros[0].erroInterno.message).toContain(mensagem);
        });

        it('O erro de concatenação de um número sugere a conversão', async () => {
            await executar(['Atribua 3 para uma contagem.', 'Escreva "A contagem é " junto com a contagem.']);
            expect(interpretador.erros[0].erroInterno.message).toContain('Converta o contagem para uma string denominada texto.');
            expect(interpretador.erros[0].erroInterno.message).toContain('Rotina para que se converta um número para uma string:');
        });

        it('Um texto concatenado não pode ser usado em aritmética', async () => {
            await executar(['Atribua "2" para um texto.', 'Escreva "Total: " junto com o texto mais 3.']);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/Um texto concatenado não pode ser usado em "mais"/);
        });

        it('Um texto não pode ser usado em aritmética', async () => {
            await executar(['Atribua "a" para uma letra.', 'Escreva a letra mais 1.']);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/"letra" não é um número.*Ele é um texto\./);
        });
    });
});
