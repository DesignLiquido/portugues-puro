import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Global } from "../../fontes/declaracoes/global";

describe('Variáveis globais', () => {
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
            ['O código de retorno é um número.', 'código de retorno', 'número', false],
            ['A contagem total é um número igual a 0.', 'contagem total', 'número', true],
            ['O servidor padrão é uma string igual a "localhost".', 'servidor padrão', 'string', true],
            ['O sinalizador de ignição é um sinalizador igual a 1.', 'sinalizador de ignição', 'sinalizador', true],
            ['A tecla Enter é uma tecla igual a 13.', 'tecla enter', 'tecla', true],
            ['O limite é um número igual para 10.', 'limite', 'número', true],
            ['O texto de espaço é " ".', 'texto de espaço', undefined, true],
            ['As cores primárias são um número igual a 3.', 'cores primárias', 'número', true],
        ])('"%s"', (frase, nome, tipo, temValor) => {
            const [declaracao] = analisar([frase]);
            expect(declaracao).toBeInstanceOf(Global);
            expect(declaracao.nome.toLowerCase()).toBe(nome);
            expect(declaracao.tipo).toBe(tipo);
            expect(declaracao.valor !== undefined).toBe(temValor);
        });

        it.each([
            ['O limite é um número.', 'O limite é um número igual a 2.', /A variável global "limite" já foi declarada na linha 1/],
        ])('Não pode ser declarada duas vezes', (primeira, segunda, mensagem) => {
            expect(() => analisar([primeira, segunda])).toThrow(mensagem);
        });

        it.each([
            ['O limite um número.', /Esperado "é" após "limite"/],
            ['O limite é um número igual 10.', /Esperado "igual a" e o valor/],
            ['O limite é um número igual a 10', /Esperado ponto final após a declaração da variável global "limite"/],
            ['A origem é uma estrutura.', /Esperado "com" e os campos da variável global "origem"/],
            ['A origem é uma estrutura com um x e um y', /Esperado ponto final após os campos da variável global "origem"/],
        ])('"%s"', (frase, mensagem) => {
            expect(() => analisar([frase])).toThrow(mensagem);
        });
    });

    describe('Execução', () => {
        it('Valores iniciais, inclusive frações e negativos, como na biblioteca original', async () => {
            const saidas = await executar([
                'O código de retorno é um número.',
                'A contagem total é um número igual a 5.',
                'O servidor padrão é uma string igual a "localhost".',
                'O lado esquerdo é um número igual a -1/4.',
                'A raiz de dois é um número igual a 1414213562/1000000000.',
                'O fator é 2.5.',
                'O nome padrão é "anônimo".',
                'O modo escuro é sim.',
                'Escreva o código de retorno.',
                'Escreva a contagem total.',
                'Escreva o servidor padrão.',
                'Escreva o lado esquerdo.',
                'Escreva a raiz de dois.',
                'Escreva o fator.',
                'Escreva o nome padrão.',
                'Escreva o modo escuro.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['0', '5', 'localhost', '-0.25', '1.414213562', '2.5', 'anônimo', 'verdadeiro']);
        });

        it('Sinalizadores aceitam 1 e 0, e caracteres aceitam códigos', async () => {
            const saidas = await executar([
                'O sinalizador de ignição é um sinalizador igual a 1.',
                'O sinal de desligamento é um sinalizador igual a 0.',
                'A próxima letra é um caractere igual a 65.',
                'O símbolo do euro é um caractere igual a 128.',
                'O separador é um caractere igual a ";".',
                'Se o sinalizador de ignição estiver ativo, escreva "ignição".',
                'Se o sinal de desligamento estiver inativo, escreva "ligado".',
                'Escreva a próxima letra junto com o símbolo do euro junto com o separador.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['ignição', 'ligado', 'A€;']);
        });

        it('Tipos definidos pelo programa, mesmo depois da declaração', async () => {
            const saidas = await executar([
                'A tecla Enter é uma tecla igual a 13.',
                'O ponto de partida é um ponto.',
                'Uma tecla é um número.',
                'Um ponto é uma estrutura com um número denominado x.',
                'Escreva a tecla Enter.',
                'Escreva o x deste ponto de partida.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['13', '0']);
        });

        it('Existem desde o início da execução e são vistas pelas rotinas', async () => {
            const saidas = await executar([
                'Conte.',
                'Conte.',
                'Escreva a contagem total.',
                'Rotina para que se conte:',
                '  Adicione 1 à contagem total.',
                'A contagem total é um número igual a 10.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['12']);
        });

        it('Podem ser alteradas, como na biblioteca original', async () => {
            const saidas = await executar([
                'O servidor padrão é "localhost".',
                'Atribua "exemplo.com" para o servidor padrão.',
                'Escreva o servidor padrão.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['exemplo.com']);
        });

        it('Podem usar variáveis globais declaradas antes', async () => {
            const saidas = await executar([
                'A largura padrão é 10.',
                'A área padrão é um número igual a a largura padrão vezes 2.',
                'Escreva a área padrão.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['20']);
        });

        it('Têm precedência sobre os caracteres com nome', async () => {
            const saidas = await executar([
                'A vírgula é um caractere igual a ";".',
                'Escreva a vírgula.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([';']);
        });

        it.each([
            ['A fração de ouro é uma fração igual a 1618033988/1000000000.', 'O tipo "fração" da variável global "fração de ouro" não foi definido. Defina o tipo, como em "Uma tecla é um número."'],
            ['O limite é um número igual a "dez".', 'O texto "dez" não pode ser o valor da variável global "limite", que é do tipo "número". Use um número.'],
            ['O nome padrão é uma string igual a 5.', 'O valor 5 não pode ser o valor da variável global "nome padrão", que é do tipo "string". Use um texto entre aspas.'],
            ['O sinal é um sinalizador igual a 2.', 'O valor 2 não pode ser o valor da variável global "sinal", que é do tipo "sinalizador". Use "sim", "não", 1 ou 0.'],
            ['O separador é um caractere igual a "ab".', 'O texto "ab" não pode ser o valor da variável global "separador", que é do tipo "caractere". Use um caractere entre aspas ou um código de 0 a 255.'],
        ])('"%s"', async (frase, mensagem) => {
            await executar([frase]);
            expect(mensagemDeErro()).toBe(mensagem);
        });
    });

    describe('Tipos próprios', () => {
        it('"O mouse é uma estrutura com ..." declara o tipo junto com a variável', () => {
            const [declaracao] = analisar([
                'O mouse é uma estrutura com',
                '  Uma tecla denominada botão esquerdo,',
                '  Uma tecla denominada botão direito.',
            ]);
            expect(declaracao).toBeInstanceOf(Global);
            expect(declaracao.tipo).toBe('mouse (tipo próprio)');
            expect(declaracao.tipoProprio.nomeBase).toBe('estrutura');
            expect(declaracao.tipoProprio.campos.map((campo: any) => campo.nome)).toEqual(['botão esquerdo', 'botão direito']);
        });

        it('"contendo" também introduz os campos', () => {
            const [declaracao] = analisar(['A tela é uma estrutura contendo uma altura e uma largura.']);
            expect(declaracao.tipoProprio.campos).toHaveLength(2);
        });

        it('Os campos começam com os valores iniciais dos seus tipos e podem ser alterados', async () => {
            const saidas = await executar([
                'Uma tecla é um número.',
                'O mouse é uma estrutura com',
                '  Uma tecla denominada botão esquerdo,',
                '  Uma tecla denominada botão direito e',
                '  Uma string denominada nome.',
                'Escreva o botão esquerdo deste mouse.',
                'Atribua 2 para o botão direito deste mouse.',
                'Atribua "óptico" para o nome deste mouse.',
                'Escreva o botão direito deste mouse.',
                'Escreva o nome deste mouse.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['0', '2', 'óptico']);
        });

        it('Rotinas enxergam a variável e os seus campos', async () => {
            const saidas = await executar([
                'Clique.',
                'Clique.',
                'Escreva os cliques deste contador.',
                'Rotina para que se clique:',
                '  Adicione 1 aos cliques deste contador.',
                'O contador é uma estrutura com um número denominado cliques.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['2']);
        });

        it('Com outra estrutura como base, tem só os seus campos e vale como uma dela, como no compilador original', async () => {
            const saidas = await executar([
                'Um ponto é uma estrutura com um número denominado x e um número denominado y.',
                'O canto é um ponto com um número denominado x, um número denominado y e uma string denominada cor.',
                'Rotina para que se mostre um ponto:',
                '  Escreva o x deste ponto.',
                'Atribua 3 para o x deste canto.',
                'Atribua "azul" para a cor deste canto.',
                'Mostre o canto.',
                'Escreva a cor deste canto.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['3', 'azul']);
        });

        it('Com uma lista como base, a variável é um item com os campos', async () => {
            const saidas = await executar([
                'A caixa de diálogo é uma lista com uma string denominada título.',
                'Atribua "Aviso" para o título desta caixa de diálogo.',
                'Escreva o título desta caixa de diálogo.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Aviso']);
        });

        it('Com um item de lista como base, a variável é um item que herda os campos e entra nas listas do item', async () => {
            const saidas = await executar([
                'Uma tarefa é uma lista com uma string denominada título.',
                'A tarefa padrão é uma tarefa com um número denominado dias de prazo.',
                'Atribua "Revisar" para o título desta tarefa padrão.',
                'Atribua 2 para o dias de prazo desta tarefa padrão.',
                'Escreva a tarefa padrão.',
                'Crie uma tarefa.',
                'Atribua "Ler" para o título desta tarefa.',
                'Acrescente a tarefa para as tarefas.',
                'Acrescente a tarefa padrão para as tarefas.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '{"título":"Revisar","dias de prazo":2}',
                '[{"título":"Ler"},{"título":"Revisar","dias de prazo":2}]',
            ]);
        });

        it('Uma lista não serve de base', async () => {
            await executar([
                'Uma tarefa é uma lista com uma string denominada título.',
                'A agenda é umas tarefas com uma string denominada dono.',
            ]);
            expect(mensagemDeErro()).toMatch(/"tarefas" não é uma estrutura nem um item de lista/);
        });

        it('O tipo próprio não se confunde com tipos do programa de mesmo nome', async () => {
            const saidas = await executar([
                'Um mouse é uma estrutura com um número denominado peso.',
                'O mouse é uma estrutura com um número denominado cliques.',
                'Atribua 5 para os cliques deste mouse.',
                'Escreva os cliques deste mouse.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['5']);
        });

        it.each([
            ['O canto é um ponto com uma cor.', 'O tipo "ponto" da variável global "canto" não foi definido. Defina o tipo, como em "Um ponto é uma estrutura com um x e um y."'],
            ['O limite é um número com uma cor.', '"número" não é uma estrutura nem um item de lista, então a variável global "limite" não pode acrescentar campos a ele. Use "uma estrutura com", como em "O mouse é uma estrutura com uma tecla denominada botão esquerdo."'],
        ])('"%s"', async (frase, mensagem) => {
            await executar([frase]);
            expect(mensagemDeErro()).toBe(mensagem);
        });

    });
});
