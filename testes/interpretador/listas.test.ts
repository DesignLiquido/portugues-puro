import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Acrescente, Anteponha, Classifique, Crie, Insira, Obtenha, Remova, Subdivida } from "../../fontes/declaracoes/listas";
import { Chamada } from "../../fontes/declaracoes/chamada";
import { Esvazie } from "../../fontes/declaracoes/esvazie";
import { pluraisDoTipo } from "../../fontes/interpretador/registro-tipos";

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

    describe('Insira', () => {
        /** Monta "as abas" com "a" e "c", deixando "a aba" no último item. */
        const abas = [
            'Uma aba é uma lista com uma string denominada nome.',
            'Atribua "a" para o nome desta aba.',
            'Acrescente a aba às abas.',
            'Crie a aba.',
            'Atribua "c" para o nome desta aba.',
            'Acrescente a aba às abas.',
            'Crie uma nova aba.',
        ];

        it.each([
            ['Insira o vértice aos vértices deste polígono após o segundo vértice.', 'após', 'segundo vértice'],
            ['Insira o vértice aos vértices deste polígono antes desse segundo vértice.', 'antes', 'segundo vértice'],
            ['Insira o elemento aos elementos desta listagem antes de o primeiro elemento selecionado desta listagem.', 'antes', 'primeiro elemento selecionado'],
            ['Insira a aba para as abas antes dessa segunda aba.', 'antes', 'segunda aba'],
            ['Insira a aba para as abas depois da segunda aba.', 'após', 'segunda aba'],
            ['Insira a página às páginas antes do item.', 'antes', 'item'],
        ])('"%s"', (frase, posicao, referencia) => {
            const [insira] = analisar([frase]);
            expect(insira).toBeInstanceOf(Insira);
            expect(insira.posicao).toBe(posicao);
            expect(insira.referencia.campo ?? insira.referencia.nome).toBe(referencia);
        });

        describe('Em textos', () => {
            it.each([
                ['Insira "," para a saudação após "Olá".', 'Olá, mundo'],
                ['Insira "!" para a saudação antes de "Olá".', '!Olá mundo'],
                ['Insira "[" para a saudação antes do caractere 1.', '[Olá mundo'],
                ['Insira "]" à saudação após a posição 9.', 'Olá mundo]'],
                ['Insira "-" para a saudação antes de o caractere 5.', 'Olá -mundo'],
                ['Insira 42 para a saudação após o caractere 3.', 'Olá42 mundo'],
                ['Insira sim para a saudação antes de 1.', 'simOlá mundo'],
                ['Insira "|" para a saudação antes da posição de corte mais 1.', 'Olá |mundo'],
                ['Insira "|" para a saudação após a posição de corte.', 'Olá |mundo'],
                ['Insira "o" para a saudação após "o".', 'Olá mundoo'], // "Olá" começa com "O" maiúsculo.
            ])('"%s" -> "%s"', async (frase, esperado) => {
                const saidas = await executar([
                    'Atribua "Olá mundo" para uma saudação.',
                    'Atribua 4 para uma posição de corte.',
                    frase,
                    'Escreva a saudação.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual([esperado]);
            });

            it('Campos de estruturas', async () => {
                const saidas = await executar([
                    'Uma linha de texto é uma estrutura com uma string.',
                    'Atribua "abc" para a string desta linha de texto.',
                    'Insira "\\\\" para a string desta linha de texto antes do caractere 1.',
                    'Escreva a string desta linha de texto.',
                ]);
                expect(interpretador.erros).toHaveLength(0);
                expect(saidas).toEqual(['\\\\abc']);
            });

            it.each([
                ['Insira "x" para a saudação após o caractere 10.', 'A posição 10 não existe em "saudação", que tem 9 caracteres. As posições vão de 1 a 9.'],
                ['Insira "x" para a saudação antes do caractere 0.', 'A posição 0 não existe em "saudação", que tem 9 caracteres. As posições vão de 1 a 9.'],
                ['Insira "x" para a saudação antes de 3 dividido por 2.', 'A posição 1.5 não existe em "saudação", que tem 9 caracteres. As posições vão de 1 a 9.'],
                ['Insira "x" para a saudação antes de "tchau".', '"saudação" não contém "tchau".'],
                ['Insira "x" para a saudação antes de "".', 'O trecho que marca o lugar da inserção não pode ser vazio.'],
                ['Insira "x" para a saudação antes de sim.', 'Em textos, "antes de" precisa de uma posição ou de um trecho, como em "antes de 3" ou "após "Olá"", e "sim" não é nem um número nem um texto.'],
            ])('Erro: "%s"', async (frase, erro) => {
                await executar(['Atribua "Olá mundo" para uma saudação.', frase]);
                expect(mensagemDeErro()).toBe(erro);
            });
        });

        it('"Insira" exige a posição', () => {
            expect(() => analisar(['Insira o vértice aos vértices.'])).toThrow(/Esperado "antes de" ou "após"/);
        });

        it('Insere antes e depois de um item, inclusive nas pontas', async () => {
            const saidas = await executar([
                ...abas,
                'Atribua "b" para o nome desta nova aba.',
                'Insira a nova aba às abas antes dessa aba.',
                'Crie uma segunda aba.',
                'Atribua "d" para o nome desta segunda aba.',
                'Insira a segunda aba às abas após a aba.',
                'Crie uma terceira aba.',
                'Atribua "início" para o nome desta terceira aba.',
                'Insira a terceira aba às abas antes da primeira aba destas abas.',
                'Escreva as abas.',
                'Escreva o nome desta última aba destas abas.',
                'Escreva o nome desta primeira aba destas abas.',
                'Escreva o nome desta aba anterior desta aba.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"nome":"início"},{"nome":"a"},{"nome":"b"},{"nome":"c"},{"nome":"d"}]',
                'd', 'início', 'b',
            ]);
        });

        it('Insere todos os itens de outra lista, que fica vazia', async () => {
            const saidas = await executar([
                ...abas,
                'Atribua "x" para o nome desta nova aba.',
                'Acrescente a nova aba às outras abas.',
                'Crie a nova aba.',
                'Atribua "y" para o nome desta nova aba.',
                'Acrescente a nova aba às outras abas.',
                'Insira as outras abas às abas após a primeira aba destas abas.',
                'Escreva as abas.',
                'Escreva as outras abas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"nome":"a"},{"nome":"x"},{"nome":"y"},{"nome":"c"}]', '[]']);
        });

        it('Usada por uma rotina de mesmo verbo, quando os tipos não correspondem a ela', async () => {
            const saidas = await executar([
                ...abas,
                'Rotina para que se insira um número para uma string antes de um outro número:',
                '  Escreva "rotina".',
                'Atribua "b" para o nome desta nova aba.',
                'Insira a nova aba às abas antes da aba.',
                'Escreva as abas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"nome":"a"},{"nome":"b"},{"nome":"c"}]']);
        });

        it('A referência precisa estar na lista', async () => {
            await executar([...abas, 'Insira a nova aba às abas após a segunda aba.']);
            expect(mensagemDeErro()).toBe('"segunda aba" não está em "abas", então não é possível inserir depois dele.');
        });

        it('O item não pode estar em outra lista', async () => {
            await executar([...abas, 'Insira a aba às abas antes da primeira aba destas abas.']);
            expect(mensagemDeErro()).toMatch(/"aba" já está em uma lista/);
        });

        it('Uma lista não pode ser inserida em si mesma', async () => {
            await executar([...abas, 'Insira as abas às abas antes da aba.']);
            expect(mensagemDeErro()).toBe('Uma lista não pode ser inserida em si mesma.');
        });
    });

    describe('Esvazie', () => {
        it('Análise', () => {
            const [esvazie] = analisar(['Esvazie a lista de formas deste documento.']);
            expect(esvazie).toBeInstanceOf(Esvazie);
            expect(esvazie.alvo.campo).toBe('lista de formas');
        });

        it('Um item passa a ser inexistente, sem sair da lista', async () => {
            const saidas = await executar([
                ...tarefas,
                'Esvazie a tarefa.',
                'Se a tarefa for inexistente, escreva "inexistente".',
                'Esvazie a tarefa.',
                'Se a tarefa for inexistente, escreva "continua inexistente".',
                'Escreva o título desta última tarefa destas tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['inexistente', 'continua inexistente', 'passar']);
        });

        it('Uma lista perde todos os itens, que podem ser usados em outras listas', async () => {
            const saidas = await executar([
                ...tarefas,
                'Atribua as tarefas para umas tarefas da semana.',
                'Atribua a primeira tarefa destas tarefas para uma tarefa guardada.',
                'Esvazie as tarefas.',
                'Escreva as tarefas.',
                'Escreva as tarefas da semana.',
                'Se as tarefas estiverem vazias, escreva "vazia".',
                'Se a próxima tarefa desta tarefa guardada for inexistente, escreva "desligada".',
                'Acrescente a tarefa guardada às outras tarefas.',
                'Escreva as outras tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[]', '[]', 'vazia', 'desligada', '[{"título":"lavar","prioridade":2}]']);
        });

        it('Os demais valores voltam ao valor inicial do seu tipo', async () => {
            const saidas = await executar([
                'Um vértice é uma lista com um número denominado x.',
                'Um nome é uma string.',
                'Um polígono é uma estrutura com uns vértices, um vértice denominado centro, um nome e 3 números denominados medidas.',
                'Atribua 5 para um número.',
                'Esvazie o número.',
                'Atribua "Ana" para o nome.',
                'Esvazie o nome.',
                'Atribua sim para um sinalizador.',
                'Esvazie o sinalizador.',
                'Escreva o número.',
                'Se o nome estiver vazio, escreva "nome vazio".',
                'Se o sinalizador estiver inativo, escreva "inativo".',
                'Atribua "P" para o nome deste polígono.',
                'Atribua 2 para o x deste centro deste polígono.',
                'Acrescente o vértice aos vértices deste polígono.',
                'Esvazie o nome deste polígono.',
                'Esvazie o centro deste polígono.',
                'Esvazie as medidas deste polígono.',
                'Escreva o polígono.',
                'Esvazie os vértices deste polígono.',
                'Escreva o polígono.',
                'Atribua "Q" para o nome deste polígono.',
                'Esvazie o polígono.',
                'Escreva o polígono.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '0', 'nome vazio', 'inativo',
                '{"vértices":[{"x":0}],"centro":null,"nome":"","medidas":[0,0,0]}',
                '{"vértices":[],"centro":null,"nome":"","medidas":[0,0,0]}',
                '{"vértices":[],"centro":{"x":0},"nome":"","medidas":[0,0,0]}',
            ]);
        });

        it('Campos de referência passam a ser inexistentes', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um número denominado valor e um próximo nó (referência).',
                'Atribua o nó ao próximo nó deste segundo nó.',
                'Esvazie o próximo nó deste segundo nó.',
                'Se o próximo nó deste segundo nó for inexistente, escreva "inexistente".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['inexistente']);
        });

        it('Os campos que encadeiam uma lista não podem ser esvaziados diretamente', async () => {
            await executar([...tarefas, 'Esvazie a próxima tarefa desta primeira tarefa destas tarefas.']);
            expect(mensagemDeErro()).toMatch(/"próxima tarefa" encadeia uma lista e não pode ser esvaziado diretamente/);

            interpretador.erros = [];
            await executar([...tarefas, 'Esvazie a primeira tarefa destas tarefas.']);
            expect(mensagemDeErro()).toMatch(/"primeira tarefa" encadeia uma lista/);
        });
    });

    describe('Obtenha', () => {
        it.each([
            ['Obtenha uma forma desde as formas desta página.', false],
            ['Obtenha a forma desde as formas (regressivamente).', true],
        ])('"%s"', (frase, regressivamente) => {
            const [obtenha] = analisar([frase]);
            expect(obtenha).toBeInstanceOf(Obtenha);
            expect(obtenha.alvo.nome).toBe('forma');
            expect(obtenha.regressivamente).toBe(regressivamente);
        });

        it('"Obtenha" exige "desde"', () => {
            expect(() => analisar(['Obtenha uma forma para as formas.'])).toThrow(/Esperado "desde"/);
        });

        it('Percorre a lista do primeiro ao último item e depois fica inexistente', async () => {
            const saidas = await executar([
                ...tarefas,
                'Esvazie a tarefa.',
                'Itere.',
                '  Obtenha a tarefa desde as tarefas.',
                '  Se a tarefa for inexistente, pare.',
                '  Escreva o título desta tarefa.',
                'Reitere.',
                'Obtenha a tarefa desde as tarefas.',
                'Escreva o título desta tarefa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['lavar', 'secar', 'passar', 'lavar']);
        });

        it('Em rotinas, com o item local introduzido por artigo indefinido', async () => {
            const saidas = await executar([
                ...tarefas,
                'Rotina para que se liste umas tarefas:',
                '  Itere.',
                '    Obtenha uma tarefa desde as tarefas.',
                '    Se a tarefa for inexistente, retorne.',
                '    Escreva o título desta tarefa.',
                '  Reitere.',
                'Rotina para que se liste umas tarefas (regressivamente):',
                '  Itere.',
                '    Obtenha uma tarefa desde as tarefas (regressivamente).',
                '    Se a tarefa for inexistente, retorne.',
                '    Escreva o título desta tarefa.',
                '  Reitere.',
                'Liste as tarefas.',
                'Liste as tarefas (regressivamente).',
                'Escreva o título desta tarefa.', // A tarefa do programa não foi alterada pelas rotinas.
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['lavar', 'secar', 'passar', 'passar', 'secar', 'lavar', 'passar']);
        });

        it('Um item de outra lista começa pelo início; uma lista vazia dá um item inexistente', async () => {
            const saidas = await executar([
                ...tarefas,
                'Obtenha a tarefa desde as tarefas.', // "passar" é o último item: não há seguinte.
                'Se a tarefa for inexistente, escreva "fim".',
                'Acrescente a nova tarefa às outras tarefas.',
                'Obtenha a nova tarefa desde as tarefas.',
                'Escreva o título desta nova tarefa.',
                'Obtenha a nova tarefa desde as tarefas vazias.',
                'Se a nova tarefa for inexistente, escreva "vazia".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['fim', 'lavar', 'vazia']);
        });

        it('Retira caracteres de um texto', async () => {
            const saidas = await executar([
                'Atribua "olá" para uma string.',
                'Itere.',
                '  Se a string estiver vazia, pare.',
                '  Obtenha um caractere desde a string.',
                '  Escreva o caractere.',
                'Reitere.',
                'Atribua "xyz" para a string.',
                'Obtenha o caractere desde a string (regressivamente).',
                'Escreva o caractere junto com "/" junto com a string.',
                'Atribua "" para a string.',
                'Obtenha o caractere desde a string.',
                'Se o caractere estiver vazio, escreva "vazio".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['o', 'l', 'á', 'z/xy', 'vazio']);
        });

        it('Exige uma lista ou um texto, e um item do tipo da lista', async () => {
            await executar(['Atribua 1 para um número.', 'Obtenha um item desde o número.']);
            expect(mensagemDeErro()).toMatch(/"número" não é uma lista, então não pode ser usado em "obtenha"/);

            interpretador.erros = [];
            await executar([...tarefas, 'Atribua 1 para um número.', 'Obtenha o número desde as tarefas.']);
            expect(mensagemDeErro()).toMatch(/"número" não é do tipo "tarefa"/);
        });
    });

    describe('Classifique', () => {
        /** Lista os títulos das tarefas, em ordem. */
        const titulos = 'Escreva as tarefas.';

        it.each([
            ['Classifique as tarefas por prioridade.', 'prioridade', false],
            ['Classifique as tarefas pela prioridade (decrescentemente).', 'prioridade', true],
            ['Classifique os elementos desta listagem pelo nome do arquivo (regressivamente).', 'nome do arquivo', true],
            ['Classifique as tarefas por o título (crescentemente).', 'título', false],
            ['Classifique os blocos.', undefined, false],
        ])('"%s"', (frase, campo, decrescente) => {
            const [classifique] = analisar([frase]);
            expect(classifique).toBeInstanceOf(Classifique);
            expect(classifique.campo).toBe(campo);
            expect(classifique.decrescente).toBe(decrescente);
        });

        it('Qualificadores desconhecidos são rejeitados', () => {
            expect(() => analisar(['Classifique as tarefas por título (horizontalmente).'])).toThrow(/Qualificador desconhecido/);
        });

        it('Por números, de forma estável, em ordem crescente e decrescente', async () => {
            const saidas = await executar([
                ...tarefas,
                'Classifique as tarefas por prioridade.',
                titulos,
                'Classifique as tarefas pela prioridade (decrescentemente).',
                titulos,
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"título":"secar","prioridade":0},{"título":"lavar","prioridade":2},{"título":"passar","prioridade":5}]',
                '[{"título":"passar","prioridade":5},{"título":"lavar","prioridade":2},{"título":"secar","prioridade":0}]',
            ]);
        });

        it('Itens com valores iguais mantêm a ordem em que estavam', async () => {
            const saidas = await executar([
                'Uma tarefa é uma lista com uma string denominada título e um número denominado prioridade.',
                ...['a:1', 'b:0', 'c:1', 'd:0'].flatMap(par => {
                    const [titulo, prioridade] = par.split(':');
                    return [
                        'Crie a tarefa.',
                        `Atribua "${titulo}" para o título desta tarefa.`,
                        `Atribua ${prioridade} para a prioridade desta tarefa.`,
                        'Acrescente a tarefa às tarefas.',
                    ];
                }),
                'Classifique as tarefas por prioridade.',
                'Obtenha uma tarefa lida desde as tarefas.',
                'Itere.',
                '  Se a tarefa lida for inexistente, pare.',
                '  Escreva o título desta tarefa lida.',
                '  Obtenha a tarefa lida desde as tarefas.',
                'Reitere.',
                'Classifique as tarefas por prioridade (decrescentemente).',
                'Escreva o título desta primeira tarefa destas tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['b', 'd', 'a', 'c', 'a']);
        });

        it('Por textos, em ordem alfabética, sem distinguir maiúsculas nem acentos, com números em ordem natural', async () => {
            const saidas = await executar([
                'Um nome é uma lista.',
                'Uma palavra é uma lista com uma string denominada texto.',
                ...['banana', 'Ábaco', 'item 10', 'abacate', 'item 9'].flatMap(texto => [
                    'Crie a palavra.',
                    `Atribua "${texto}" para o texto desta palavra.`,
                    'Acrescente a palavra às palavras.',
                ]),
                'Classifique as palavras.', // Um único campo: não é preciso dizer qual.
                'Escreva as palavras.',
                'Escreva o texto desta palavra anterior desta última palavra destas palavras.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"texto":"abacate"},{"texto":"Ábaco"},{"texto":"banana"},{"texto":"item 9"},{"texto":"item 10"}]',
                'item 9',
            ]);
        });

        it('Listas vazias ou com um item não mudam', async () => {
            const saidas = await executar([
                'Uma tarefa é uma lista com um número denominado prioridade.',
                'Classifique as tarefas por prioridade.',
                'Acrescente a tarefa às tarefas.',
                'Classifique as tarefas por prioridade.',
                titulos,
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"prioridade":0}]']);
        });

        it('Uma rotina de mesmo nome tem precedência quando os tipos correspondem', async () => {
            const saidas = await executar([
                ...tarefas,
                'Rotina para que se classifique umas tarefas por prioridade:',
                '  Escreva "rotina".',
                'Classifique as tarefas por prioridade.',
                'Classifique as tarefas por título.',
                titulos,
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                'rotina',
                '[{"título":"lavar","prioridade":2},{"título":"passar","prioridade":5},{"título":"secar","prioridade":0}]',
            ]);
        });

        it('Erros', async () => {
            await executar([...tarefas, 'Classifique as tarefas.']);
            expect(mensagemDeErro()).toMatch(/Diga por qual campo classificar os itens do tipo "tarefa", como em "por título"/);

            interpretador = new Interpretador();
            await executar([...tarefas, 'Classifique as tarefas por cor.']);
            expect(mensagemDeErro()).toBe('Os itens de "tarefas" não possuem o campo "cor".');

            interpretador = new Interpretador();
            await executar(['Um nó é uma lista com um próximo item (referência).', 'Acrescente o nó aos nós.', 'Crie o nó.', 'Acrescente o nó aos nós.', 'Classifique os nós.']);
            expect(mensagemDeErro()).toMatch(/os valores desse campo precisam ser todos números ou todos textos/);

            interpretador = new Interpretador();
            await executar(['Atribua 1 para um número.', 'Classifique o número por valor.']);
            expect(mensagemDeErro()).toMatch(/"número" não é uma lista/);
        });
    });

    describe('Subdivida', () => {
        /** Monta "os elementos" com os valores dados. */
        const elementos = (...valores: number[]) => [
            'Um elemento é uma lista com um número denominado valor.',
            ...valores.flatMap(valor => [
                'Crie o elemento.',
                `Atribua ${valor} para o valor deste elemento.`,
                'Acrescente o elemento aos elementos.',
            ]),
        ];

        it.each([
            ['Subdivida os elementos em uns elementos anteriores e uns elementos posteriores.', 2, false, false],
            ['Subdivida as listas em as listas anteriores e as listas posteriores sob a lista.', 2, true, false],
            ['Subdivida a string em um subtexto anterior e um subtexto posterior usando "=".', 2, false, true],
            ['Subdivida "a,b" em uns conjuntos de texto usando ",".', 1, false, true],
        ])('"%s"', (frase, partes, comSob, comSeparador) => {
            const [subdivida] = analisar([frase]);
            expect(subdivida).toBeInstanceOf(Subdivida);
            expect(subdivida.alvos).toHaveLength(partes);
            expect(subdivida.sob !== undefined).toBe(comSob);
            expect(subdivida.separador !== undefined).toBe(comSeparador);
        });

        it('Divide uma lista ao meio; a lista original fica vazia', async () => {
            const saidas = await executar([
                ...elementos(1, 2, 3, 4, 5),
                'Subdivida os elementos em uns elementos baixos e uns elementos altos.',
                'Escreva os elementos baixos.',
                'Escreva os elementos altos.',
                'Escreva os elementos.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"valor":1},{"valor":2}]', '[{"valor":3},{"valor":4},{"valor":5}]', '[]']);
        });

        it('Com "sob", a segunda parte começa no item; sem o item, tudo vai para a primeira', async () => {
            const saidas = await executar([
                ...elementos(1, 2, 3, 4),
                'Subdivida os elementos em uns elementos baixos e uns elementos altos sob o último elemento destes elementos.',
                'Escreva os elementos baixos.',
                'Escreva os elementos altos.',
                'Esvazie o elemento.',
                'Subdivida os elementos baixos em os elementos baixos e os elementos altos sob o elemento.',
                'Escreva os elementos baixos.',
                'Escreva os elementos altos.',
                'Se o elemento anterior deste primeiro elemento destes elementos baixos for inexistente, escreva "ligada".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"valor":1},{"valor":2},{"valor":3}]', '[{"valor":4}]',
                '[{"valor":1},{"valor":2},{"valor":3}]', '[]',
                'ligada',
            ]);
        });

        it('Ordenação por intercalação escrita na linguagem, como no Explorador de Arquivos original', async () => {
            const saidas = await executar([
                'Rotina para que se ordene uns elementos:',
                '  Se o primeiro elemento destes elementos for o último elemento destes elementos, retorne.',
                '  Subdivida os elementos em uns elementos anteriores e uns elementos posteriores.',
                '  Ordene os elementos anteriores.',
                '  Ordene os elementos posteriores.',
                '  Itere.',
                '    Atribua o primeiro elemento destes elementos anteriores para um elemento anterior.',
                '    Atribua o primeiro elemento destes elementos posteriores para um elemento posterior.',
                '    Se o elemento anterior for inexistente,',
                '      Insira os elementos posteriores aos elementos após o último elemento destes elementos;',
                '      Retorne.',
                '    Se o elemento posterior for inexistente,',
                '      Insira os elementos anteriores aos elementos após o último elemento destes elementos;',
                '      Retorne.',
                '    Se o valor deste elemento anterior for menor do que ou igual ao valor deste elemento posterior,',
                '      Remova o elemento anterior desde os elementos anteriores;',
                '      Acrescente o elemento anterior aos elementos;',
                '      Reitere.',
                '    Remova o elemento posterior desde os elementos posteriores.',
                '    Acrescente o elemento posterior aos elementos.',
                '  Reitere.',
                ...elementos(5, 3, 8, 1, 9, 2, 7),
                'Ordene os elementos.',
                'Escreva os elementos.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['[{"valor":1},{"valor":2},{"valor":3},{"valor":5},{"valor":7},{"valor":8},{"valor":9}]']);
        });

        it('Divide um texto em duas partes pelo separador', async () => {
            const saidas = await executar([
                'Atribua "nome=Ana=Lima" para uma string.',
                'Subdivida a string em um subtexto anterior e um subtexto posterior usando "=".',
                'Escreva o subtexto anterior junto com "|" junto com o subtexto posterior.',
                'Subdivida "sem separador" em o subtexto anterior e o subtexto posterior usando "=".',
                'Escreva o subtexto anterior junto com "|" junto com o subtexto posterior.',
                'Subdivida o subtexto anterior em o subtexto anterior e o subtexto posterior usando " ".',
                'Escreva o subtexto anterior junto com "|" junto com o subtexto posterior.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['nome|Ana=Lima', 'sem separador|', 'sem|separador']);
        });

        it('Divide um texto em uma lista de partes', async () => {
            const saidas = await executar([
                'Um conjunto de texto é uma lista com uma string.',
                'Subdivida "a,b,,c," em uns conjuntos de texto usando ",".',
                'Escreva os conjuntos de texto.',
                'Subdivida "x;y" em os conjuntos de texto usando ";".',
                'Escreva os conjuntos de texto.',
                'Subdivida "" em os conjuntos de texto usando ";".',
                'Escreva os conjuntos de texto.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[{"string":"a"},{"string":"b"},{"string":""},{"string":"c"},{"string":""}]',
                '[{"string":"x"},{"string":"y"}]',
                '[]',
            ]);
        });

        it.each([
            ['Subdivida os elementos em uns elementos anteriores.', /Uma lista é subdividida em duas/],
            ['Subdivida os elementos em os elementos e os elementos.', /As duas partes precisam ser listas diferentes/],
            ['Subdivida os elementos em uns elementos baixos e uns elementos altos usando ",".', /"usando" só pode ser usado ao subdividir textos/],
            ['Subdivida os elementos em uns elementos baixos e umas tarefas.', /"tarefas" não é uma lista de itens do tipo "elemento"/],
            ['Subdivida os elementos em uns elementos baixos e uns elementos altos sob um outro elemento.', /"outro elemento" não está em "elementos"/],
            ['Subdivida "a=b" em um subtexto anterior e um subtexto posterior.', /Diga qual separador usar/],
            ['Subdivida "a=b" em um subtexto anterior e um subtexto posterior usando "".', /O separador não pode ser vazio/],
            ['Subdivida "a=b" em um subtexto anterior e um subtexto posterior sob o elemento.', /"sob" só pode ser usado ao subdividir listas/],
        ])('Erro: "%s"', async (frase, erro) => {
            await executar([...elementos(1, 2), 'Uma tarefa é uma lista.', frase]);
            expect(mensagemDeErro()).toMatch(erro);
        });
    });

    describe('Anteponha', () => {
        it('Análise', () => {
            const [anteponha] = analisar(['Anteponha o caractere de espaço para a string desta linha de texto.']);
            expect(anteponha).toBeInstanceOf(Anteponha);
            expect(anteponha.valor.nome).toBe('caractere de espaço');
            expect(anteponha.alvo.campo).toBe('string');
        });

        it('Põe um texto no início de outro', async () => {
            const saidas = await executar([
                'Atribua "42" para uma string.',
                'Anteponha "-" para a string.',
                'Anteponha 0 à string.',
                'Escreva a string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['0-42']);
        });

        it('Põe um item no início de uma lista, inclusive vazia', async () => {
            const saidas = await executar([
                ...tarefas,
                'Crie uma tarefa urgente.',
                'Atribua "urgente" para o título desta tarefa urgente.',
                'Anteponha a tarefa urgente às tarefas.',
                'Escreva o título desta primeira tarefa destas tarefas.',
                'Escreva o título desta tarefa anterior desta próxima tarefa desta primeira tarefa destas tarefas.',
                'Crie a tarefa urgente.',
                'Anteponha a tarefa urgente às tarefas vazias.',
                'Se a primeira tarefa destas tarefas vazias for a última tarefa destas tarefas vazias, escreva "um só item".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['urgente', 'urgente', 'um só item']);
        });

        it('Acrescente e Anteponha movem todos os itens de outra lista, na mesma ordem', async () => {
            const saidas = await executar([
                ...tarefas,
                'Crie uma tarefa extra.',
                'Atribua "x" para o título desta tarefa extra.',
                'Acrescente a tarefa extra às tarefas extras.',
                'Crie a tarefa extra.',
                'Atribua "y" para o título desta tarefa extra.',
                'Acrescente a tarefa extra às tarefas extras.',
                'Anteponha as tarefas extras às tarefas.',
                'Escreva as tarefas extras.',
                'Remova a primeira tarefa destas tarefas desde as tarefas.',
                'Remova a primeira tarefa destas tarefas desde as tarefas.',
                'Atribua a última tarefa destas tarefas para a tarefa.',
                'Remova a tarefa desde as tarefas.',
                'Acrescente a tarefa às tarefas extras.',
                'Acrescente as tarefas extras às tarefas.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '[]',
                '[{"título":"lavar","prioridade":2},{"título":"secar","prioridade":0},{"título":"passar","prioridade":5}]',
            ]);
        });

        it('Erros', async () => {
            await executar([...tarefas, 'Anteponha as tarefas às tarefas.']);
            expect(mensagemDeErro()).toBe('Uma lista não pode ser anteposta a si mesma.');

            interpretador = new Interpretador();
            await executar([...tarefas, 'Anteponha a tarefa às tarefas.']);
            expect(mensagemDeErro()).toMatch(/"tarefa" já está em uma lista/);

            interpretador = new Interpretador();
            await executar([...tarefas, 'Anteponha 5 às tarefas.']);
            expect(mensagemDeErro()).toMatch(/"5" não é do tipo "tarefa", então não pode ser usado em "anteponha"/);
        });
    });

    describe('Erros', () => {
        it('Um item não pode estar em duas listas', async () => {
            await executar([
                'Um item é uma lista.',
                'Acrescente o item aos itens.',
                'Acrescente o item aos itens.',
            ]);
            expect(mensagemDeErro()).toMatch(/"item" já está em uma lista.*monte um item novo com "Crie"\./);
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
