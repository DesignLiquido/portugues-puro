import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { Encontre } from "../../fontes/declaracoes/encontre";
import { Chamada } from "../../fontes/declaracoes/chamada";
import { Se } from "../../fontes/declaracoes/se";

describe('Posições em textos', () => {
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

    describe('Encontre', () => {
        it.each([
            ['Encontre uma posição na string usando ",".', 'posição', false],
            ['Encontre a posição do ponto no nome do arquivo usando "." (regressivamente).', 'posição do ponto', true],
            ['Encontre o início desta ficha em "a=b" usando "=".', 'início', false],
        ])('"%s"', (frase, alvo, regressivamente) => {
            const [encontre] = analisar([frase]);
            expect(encontre).toBeInstanceOf(Encontre);
            expect(encontre.alvo.campo ?? encontre.alvo.nome).toBe(alvo);
            expect(encontre.regressivamente).toBe(regressivamente);
        });

        it.each([
            ['Encontre uma posição usando ",".', /Esperado "em", "na" ou "no"/],
            ['Encontre uma posição na string.', /Esperado "usando"/],
        ])('Erro de sintaxe: "%s"', (frase, erro) => {
            expect(() => analisar([frase])).toThrow(erro);
        });

        it('Uma rotina de mesmo nome guarda o comando como alternativa', () => {
            const declaracoes = analisar([
                'Rotina para que se encontre um subtexto em uma string usando uma segunda string:',
                '  Escreva "rotina".',
                'Encontre uma posição na string usando ",".',
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[1].alternativa).toBeInstanceOf(Encontre);
        });

        it.each([
            ['"."', '', '8'],
            ['"."', ' (regressivamente)', '12'],
            ['"tar"', '', '9'],
            ['"arquivo.tar.gz"', '', '1'],
            ['"zip"', '', '0'],
            ['"ARQUIVO"', '', '1'], // Como na biblioteca original, sem diferenciar maiúsculas de minúsculas.
            ['".TAR"', '', '8'],
            ['"z"', ' (regressivamente)', '14'],
        ])('Procurando %s%s: %s', async (trecho, qualificador, esperado) => {
            const saidas = await executar([
                'Atribua "arquivo.tar.gz" para um nome do arquivo.',
                `Encontre uma posição no nome do arquivo usando ${trecho}${qualificador}.`,
                'Escreva a posição.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([esperado]);
        });

        it('A posição encontrada serve para "Insira", e campos de estruturas recebem posições', async () => {
            const saidas = await executar([
                'Atribua "arquivo.tar.gz" para um nome do arquivo.',
                'Encontre uma posição do ponto no nome do arquivo usando ".".',
                'Insira "-v2" para o nome do arquivo antes da posição do ponto.',
                'Escreva o nome do arquivo.',
                'Uma ficha é uma estrutura com um número denominado início e uma string denominada texto.',
                'Atribua "chave=valor" para o texto desta ficha.',
                'Encontre o início desta ficha no texto desta ficha usando "=".',
                'Escreva a ficha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['arquivo-v2.tar.gz', '{"início":6,"texto":"chave=valor"}']);
        });

        it('Procura números e sinalizadores convertidos em texto', async () => {
            const saidas = await executar([
                'Encontre uma posição em "versão 42" usando 4 vezes 10 mais 2.',
                'Escreva a posição.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['8']);
        });

        it('Um laço que encontra todas as ocorrências, usando "Subdivida" e "quantidade de caracteres"', async () => {
            const saidas = await executar([
                'Atribua "a,b,c" para uma string.',
                'Atribua 0 para um deslocamento.',
                'Itere.',
                '  Encontre uma posição na string usando ",".',
                '  Se a posição for 0, pare.',
                '  Escreva a posição mais o deslocamento.',
                '  Adicione a posição ao deslocamento.',
                '  Subdivida a string em um trecho anterior e a string usando ",".',
                'Reitere.',
                'Escreva a quantidade de caracteres desta string.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['2', '4', '1']);
        });

        it.each([
            ['Atribua 5 para um número.', 'Encontre uma posição no número usando "5".', '"número" não é um texto, então não é possível procurar nele com "encontre".'],
            ['Atribua "abc" para uma string.', 'Encontre uma posição na string usando "".', 'O trecho a procurar não pode ser vazio.'],
            ['Uma resposta é uma string.', 'Encontre a resposta em "abc" usando "b".', '"resposta" é do tipo "resposta" e não pode receber uma posição. Use um número, como em "Encontre uma posição na string usando ",".".'],
        ])('Erro: "%s %s"', async (preparo, frase, erro) => {
            await executar([preparo, frase]);
            expect(mensagemDeErro()).toBe(erro);
        });
    });

    describe('A quantidade de caracteres', () => {
        it('De conceitos, campos e textos vazios', async () => {
            const saidas = await executar([
                'Atribua "Olá" para uma saudação.',
                'Escreva a quantidade de caracteres desta saudação.',
                'Uma ficha é uma estrutura com uma string denominada texto.',
                'Atribua "chave=valor" para o texto desta ficha.',
                'Escreva a quantidade de caracteres deste texto desta ficha.',
                'Escreva a quantidade de caracteres desta string vazia.',
                'Se a quantidade de caracteres desta saudação for maior do que 2, escreva "longa".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['3', '11', '0', 'longa']);
        });

        it('Estruturas com um campo de mesmo nome continuam usando o campo', async () => {
            const saidas = await executar([
                'Uma string longa é uma estrutura com um número denominado quantidade de caracteres.',
                'Atribua 99 para a quantidade de caracteres desta string longa.',
                'Escreva a quantidade de caracteres desta string longa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['99']);
        });

        it('Não pode ser alterada', async () => {
            await executar(['Atribua "abc" para uma string.', 'Atribua 5 para a quantidade de caracteres desta string.']);
            expect(mensagemDeErro()).toMatch(/"string" não é uma estrutura, então não possui o campo "quantidade de caracteres"/);
        });
    });

    describe('Condições sobre textos', () => {
        it.each([
            ['Se a string começa com "ab", escreva "s".', 'comeca', false, 'string'],
            ['Se o nome do arquivo não termina com ".pop", escreva "s".', 'termina', true, 'nome do arquivo'],
            ['Se as strings começarem com o prefixo, escreva "s".', 'comeca', false, 'strings'],
            ['Se a string terminar com o sufixo, escreva "s".', 'termina', false, 'string'],
            ['Se a string contém ",", escreva "s".', 'contem', false, 'string'],
            ['Se a string não contiver o separador, escreva "s".', 'contem', true, 'string'],
            ['Se o trecho estiver na string, escreva "s".', 'contido', false, 'trecho'],
            ['Se o trecho não estiver no nome do arquivo, escreva "s".', 'contido', true, 'trecho'],
            ['Se o trecho estiver em "abc", escreva "s".', 'contido', false, 'trecho'],
            ['Se a string estiver em branco, escreva "s".', 'vazio', false, 'string'],
        ])('"%s"', (frase, operador, negada, esquerda) => {
            const [se] = analisar([frase]);
            expect(se).toBeInstanceOf(Se);
            expect(se.condicao.operador).toBe(operador);
            expect(se.condicao.negada).toBe(negada);
            expect(se.condicao.esquerda.nome).toBe(esquerda);
        });

        it('Palavras como "começa" continuam podendo fazer parte de nomes', async () => {
            const saidas = await executar([
                'Atribua "x" para a string começa.',
                'Atribua "y" para o termina.',
                'Escreva a string começa junto com o termina.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['xy']);
        });

        it('Avalia as condições', async () => {
            const saidas = await executar([
                'Atribua "programa.pop" para o nome do arquivo.',
                'Atribua ".pop" para um sufixo.',
                'Se o nome do arquivo começa com "prog", escreva "começa".',
                'Se o nome do arquivo não começa com "pop", escreva "não começa".',
                'Se o nome do arquivo terminar com o sufixo, escreva "termina".',
                'Se o nome do arquivo contém "ma.p", escreva "contém".',
                'Se o nome do arquivo não contiver "x", escreva "não contém".',
                'Se o sufixo estiver no nome do arquivo, escreva "está".',
                'Se "x" não estiver no nome do arquivo, escreva "não está".',
                'Se "ama" estiver em "programa", escreva "está em".',
                'Se o nome do arquivo começa com "", escreva "vazio".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['começa', 'não começa', 'termina', 'contém', 'não contém', 'está', 'não está', 'está em', 'vazio']);
        });

        it('Uma rotina de decisão do usuário tem precedência', async () => {
            const saidas = await executar([
                'Função para que se determine se uma string começa com uma segunda string:',
                '  Diga sim.',
                'Atribua "abc" para uma string.',
                'Se a string começa com "z", escreva "do usuário".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['do usuário']);
        });

        it('Testa se uma lista contém um item', async () => {
            const saidas = await executar([
                'Uma tarefa é uma lista com uma string denominada título.',
                'Crie uma tarefa.',
                'Acrescente a tarefa para as tarefas.',
                'Crie uma outra tarefa.',
                'Se as tarefas contêm a tarefa, escreva "contém".',
                'Se a tarefa estiver nas tarefas, escreva "está".',
                'Se a outra tarefa não estiver nas tarefas, escreva "não está".',
                'Se as tarefas não contiverem a outra tarefa, escreva "não contém".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['contém', 'está', 'não está', 'não contém']);
        });

        it.each([
            ['Atribua 5 para um número.', 'Se o número começa com "5", escreva "s".', '"número" não é um texto, então não pode ser usado em "começa com".'],
            ['Atribua 5 para um número.', 'Se "5" estiver no número, escreva "s".', '"número" não é um texto, então não pode ser usado em "estiver em".'],
        ])('"%s %s"', async (preparo, frase, mensagem) => {
            await executar([preparo, frase]);
            expect(mensagemDeErro()).toBe(mensagem);
        });
    });

    describe('Comparações entre textos', () => {
        it('Não diferenciam maiúsculas de minúsculas, como na biblioteca original', async () => {
            const saidas = await executar([
                'Atribua "Programa.POP" para o nome do arquivo.',
                'Se o nome do arquivo for "programa.pop", escreva "igual".',
                'Se o nome do arquivo for igual a "PROGRAMA.pop", escreva "igual a".',
                'Se o nome do arquivo não for diferente de "programa.pop", escreva "não diferente".',
                'Se o nome do arquivo for diferente de "programa.txt", escreva "diferente".',
                'Se o nome do arquivo começa com "PROG", escreva "começa".',
                'Se o nome do arquivo termina com ".pop", escreva "termina".',
                'Se o nome do arquivo contém "GRAMA", escreva "contém".',
                'Se "ma.p" estiver no nome do arquivo, escreva "está".',
                'Se "Banana" for menor do que "abacaxi", escreva "errado".',
                'Se "abacaxi" for menor do que "Banana", escreva "menor".',
                'Se "Maçã" estiver entre "laranja" e "NOZ", escreva "entre".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['igual', 'igual a', 'não diferente', 'diferente', 'começa', 'termina', 'contém', 'está', 'menor', 'entre']);
        });

        it('Por padrão, diferenciam acentos', async () => {
            const saidas = await executar([
                'Atribua "Ação" para uma palavra.',
                'Se a palavra for "acao", escreva "errado".',
                'Se a palavra for "AÇÃO", escreva "igual".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['igual']);
        });

        it('Com "(comparação de caracteres acentuados)", ignoram acentos', async () => {
            const saidas = await executar([
                'Atribua "Ação" para uma palavra.',
                'Se a palavra for "acao" (comparação de caracteres acentuados), escreva "igual".',
                'Se a palavra não for "acao" (comparação de caracteres acentuados), escreva "errado".',
                'Se a palavra começa com "AC" (comparação de caracteres acentuados), escreva "começa".',
                'Se "çã" estiver na palavra (comparação de caracteres acentuados), escreva "está".',
                'Se "cao" estiver na palavra (comparação de caracteres acentuados), escreva "está sem acento".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['igual', 'começa', 'está', 'está sem acento']);
        });

        it('O qualificador é registrado na condição', () => {
            const [se] = analisar(['Se a palavra for "acao" (comparação de caracteres acentuados), escreva "s".']);
            expect(se.condicao.operador).toBe('igual');
            expect(se.condicao.ignorarAcentos).toBe(true);
        });

        it('Textos em estruturas também são comparados sem diferenciar maiúsculas', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com uma string denominada chave.',
                'Atribua "Nome" para a chave desta ficha.',
                'Atribua "NOME" para a chave desta segunda ficha.',
                'Se a ficha for a segunda ficha, escreva "iguais".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['iguais']);
        });

        it.each([
            ['Se a palavra for "acao" (sem acentos), escreva "s".', /Qualificador desconhecido em uma condição: \(sem acentos\)/],
            ['Se a palavra estiver em branco (comparação de caracteres acentuados), escreva "s".', /só pode ser usado em condições que comparam valores/],
        ])('"%s"', (frase, mensagem) => {
            expect(() => analisar([frase])).toThrow(mensagem);
        });
    });
});
