import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";
import { Acrescente, Crie, Remova } from "../fontes/declaracoes/listas";
import { Chamada } from "../fontes/declaracoes/chamada";
import { pluraisDoTipo } from "../fontes/interpretador/registro-tipos";

describe('Listas', () => {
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

    /** Monta a lista "as tarefas" com três tarefas. */
    const tarefas = [
        'Uma tarefa é uma lista com uma string denominada título e um número denominado prioridade.',
        'Atribua "lavar" para o título desta tarefa.',
        'Atribua 2 para a prioridade desta tarefa.',
        'Acrescente a tarefa às tarefas.',
        'Crie a tarefa.',
        'Atribua "secar" para o título desta tarefa.',
        'Acrescente a tarefa às tarefas.',
        'Crie a tarefa.',
        'Atribua "passar" para o título desta tarefa.',
        'Atribua 5 para a prioridade desta tarefa.',
        'Acrescente a tarefa às tarefas.',
    ];

    describe('Plurais', () => {
        it.each([
            ['vértice', 'vértices'],
            ['item', 'itens'],
            ['ordem', 'ordens'],
            ['cor', 'cores'],
            ['papel', 'papéis'],
            ['sinal', 'sinais'],
            ['canção', 'canções'],
            ['caixa de texto', 'caixas de texto'],
            ['linha reta', 'linhas retas'],
        ])('"%s" tem o plural "%s"', (singular, plural) => {
            expect(pluraisDoTipo(singular)).toContain(plural);
        });
    });

    describe('Análise', () => {
        it('Crie, Acrescente e Remova', () => {
            const [crie, acrescente, acrescenteAo, remova] = analisar([
                'Crie um vértice.',
                'Acrescente o vértice para os vértices deste polígono.',
                'Acrescente "!" ao nome.',
                'Remova o primeiro vértice destes vértices desde os vértices.',
            ]);
            expect(crie).toBeInstanceOf(Crie);
            expect(crie.alvo.nome).toBe('vértice');
            expect(acrescente).toBeInstanceOf(Acrescente);
            expect(acrescente.valor.nome).toBe('vértice');
            expect(acrescente.alvo.campo).toBe('vértices');
            expect(acrescenteAo.alvo.nome).toBe('nome');
            expect(remova).toBeInstanceOf(Remova);
            expect(remova.item.campo).toBe('primeiro vértice');
            expect(remova.lista.nome).toBe('vértices');
        });

        it('"Remova" exige "desde"', () => {
            expect(() => analisar(['Remova o vértice para os vértices.'])).toThrow(/Esperado "desde"/);
        });

        it('O plural de um tipo de lista delimita parâmetros de rotinas', () => {
            const [, rotina] = analisar([
                'Um vértice é uma lista.',
                'Rotina para que se conte uns vértices usando um número:',
                '  Escreva o número.',
            ]);
            const parametros = rotina.cabecalhos[0].parametros.map((p: any) => p.nome);
            expect(parametros).toEqual(['vértices', 'número']);
        });

        it('Uma chamada que também é um comando guarda o comando como alternativa', () => {
            const declaracoes = analisar([
                'Rotina para que se acrescente um número para um polígono:',
                '  Escreva o número.',
                'Acrescente o vértice para os vértices deste polígono.',
            ]);
            const chamada = declaracoes[1];
            expect(chamada).toBeInstanceOf(Chamada);
            expect(chamada.alternativa).toBeInstanceOf(Acrescente);
        });
    });

    describe('Execução', () => {
        it('Acrescente monta a lista, que é escrita como a sequência dos seus itens', async () => {
            const saidas = await executar([...tarefas, 'Escreva as tarefas.']);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"título":"lavar","prioridade":2},{"título":"secar","prioridade":0},{"título":"passar","prioridade":5}]'
            ]);
        });

        it('Uma lista nova é vazia', async () => {
            const saidas = await executar([
                'Um vértice é uma lista.',
                'Escreva os vértices.',
                'Se os vértices estiverem vazios, escreva "vazia".',
                'Se o primeiro vértice destes vértices for inexistente, escreva "sem primeiro".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[]', 'vazia', 'sem primeiro']);
        });

        it('Percorre a lista do primeiro ao último item, alterando os itens', async () => {
            const saidas = await executar([
                ...tarefas,
                'Atribua a primeira tarefa destas tarefas para a tarefa.',
                'Itere.',
                '  Se a tarefa for inexistente, pare.',
                '  Escreva "- " junto com o título desta tarefa.',
                '  Adicione 10 à prioridade desta tarefa.',
                '  Atribua a próxima tarefa desta tarefa para a tarefa.',
                'Reitere.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '- lavar', '- secar', '- passar',
                '[{"título":"lavar","prioridade":12},{"título":"secar","prioridade":10},{"título":"passar","prioridade":15}]'
            ]);
        });

        it('Percorre a lista do último ao primeiro item', async () => {
            const saidas = await executar([
                ...tarefas,
                'Atribua a última tarefa destas tarefas para a tarefa.',
                'Itere.',
                '  Se a tarefa for inexistente, pare.',
                '  Escreva o título desta tarefa.',
                '  Atribua a tarefa anterior desta tarefa para a tarefa.',
                'Reitere.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['passar', 'secar', 'lavar']);
        });

        it('Formas alternativas dos campos: "próximo", "primeiro", "último" e "precedente"', async () => {
            const saidas = await executar([
                ...tarefas,
                'Escreva o título deste próximo tarefa deste primeiro tarefa destas tarefas.',
                'Escreva o título desta precedente tarefa desta última tarefa destas tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['secar', 'secar']);
        });

        it('Remova retira um item do meio, do início e do fim', async () => {
            const saidas = await executar([
                ...tarefas,
                'Atribua a próxima tarefa desta primeira tarefa destas tarefas para uma tarefa retirada.',
                'Remova a tarefa retirada desde as tarefas.',
                'Escreva as tarefas.',
                'Escreva a tarefa retirada.',
                'Remova a primeira tarefa destas tarefas desde as tarefas.',
                'Remova a última tarefa destas tarefas desde as tarefas.',
                'Escreva as tarefas.',
                'Acrescente a tarefa retirada às tarefas.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"título":"lavar","prioridade":2},{"título":"passar","prioridade":5}]',
                '{"título":"secar","prioridade":0}',
                '[]',
                '[{"título":"secar","prioridade":0}]',
            ]);
        });

        it('Itens são comparados pela identidade', async () => {
            const saidas = await executar([
                'Um vértice é uma lista com um número denominado x.',
                'Acrescente o vértice aos vértices.',
                'Crie o vértice.',
                'Acrescente o vértice aos vértices.',
                'Se o primeiro vértice destes vértices for o último vértice destes vértices, escreva "mesmo".',
                'Se o último vértice destes vértices for o vértice, escreva "o último é o vértice".',
                'Se o primeiro vértice destes vértices for diferente do vértice, escreva "o primeiro é outro".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['o último é o vértice', 'o primeiro é outro']);
        });

        it('Listas em estruturas e rotinas que as recebem, com comando e rotina de mesmo verbo', async () => {
            const saidas = await executar([
                'Um vértice é uma lista com um número denominado x.',
                'Um polígono é uma estrutura com uns vértices e uma string denominada nome.',
                '',
                'Rotina para que se conte uns vértices:',
                '  Atribua 0 para um total.',
                '  Atribua o primeiro vértice destes vértices para um vértice.',
                '  Itere.',
                '    Se o vértice for inexistente, pare.',
                '    Adicione 1 ao total.',
                '    Atribua o próximo vértice deste vértice para o vértice.',
                '  Reitere.',
                '  Escreva "total: " junto com o total.',
                '',
                'Rotina para que se acrescente um número para um polígono:',
                '  Crie um vértice.',
                '  Atribua o número para o x deste vértice.',
                '  Acrescente o vértice para os vértices deste polígono.',
                '',
                'Acrescente 3 ao polígono.',
                'Acrescente 7 ao polígono.',
                'Conte os vértices deste polígono.',
                'Escreva o polígono.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['total: 2', '{"vértices":[{"x":3},{"x":7}],"nome":""}']);
        });

        it('Nomes compostos e plurais irregulares', async () => {
            const saidas = await executar([
                'Uma caixa de texto é uma lista com uma string denominada conteúdo.',
                'Um item é uma lista.',
                'Atribua "oi" para o conteúdo desta caixa de texto.',
                'Acrescente a caixa de texto às caixas de texto.',
                'Acrescente o item aos itens.',
                'Escreva as caixas de texto.',
                'Escreva os itens.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"conteúdo":"oi"}]', '[{}]']);
        });

        it('Acrescente concatena ao fim de um texto', async () => {
            const saidas = await executar([
                'Um nome é uma string.',
                'Atribua "Ana" para o nome.',
                'Acrescente " Lima" ao nome.',
                'Acrescente 2 ao nome.',
                'Escreva o nome.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Ana Lima2']);
        });

        it('Crie dá um valor novo a um campo', async () => {
            const saidas = await executar([
                'Um vértice é uma lista com um número denominado x.',
                'Uma aresta é uma estrutura com um vértice e um número denominado peso.',
                'Atribua 4 para o x deste vértice desta aresta.',
                'Crie o vértice desta aresta.',
                'Escreva a aresta.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"vértice":{"x":0},"peso":0}']);
        });
    });

    describe('Erros', () => {
        it('Um item não pode estar em duas listas', async () => {
            await executar([
                'Um item é uma lista.',
                'Acrescente o item aos itens.',
                'Acrescente o item aos itens.',
            ]);
            expect(mensagemDeErro()).toMatch(/"item" já está em uma lista.*Crie um item\./);
        });

        it('Remova exige que o item esteja na lista', async () => {
            await executar([
                'Um item é uma lista.',
                'Remova o item desde os itens.',
            ]);
            expect(mensagemDeErro()).toBe('"item" não está em "itens".');
        });

        it('Só itens do tipo da lista podem ser acrescentados', async () => {
            await executar([
                'Um item é uma lista.',
                'Acrescente 5 aos itens.',
            ]);
            expect(mensagemDeErro()).toMatch(/"5" não é do tipo "item"/);
        });

        it('Acrescente exige uma lista ou um texto', async () => {
            await executar([
                'Um item é uma lista.',
                'Atribua 1 para um número.',
                'Acrescente o item ao número.',
            ]);
            expect(mensagemDeErro()).toMatch(/"número" não é uma lista/);
        });

        it('Crie exige um tipo conhecido', async () => {
            await executar(['Crie um desconhecido.']);
            expect(mensagemDeErro()).toMatch(/Não é possível criar "desconhecido"/);
        });

        it('Um item inexistente não pode ser removido', async () => {
            await executar([
                'Um item é uma lista.',
                'Remova o primeiro item destes itens desde os itens.',
            ]);
            expect(mensagemDeErro()).toMatch(/"primeiro item de itens" é inexistente/);
        });
    });
});
