import { Lexador } from "../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../fontes/interpretador/interpretador";
import { Encontre } from "../fontes/declaracoes/encontre";
import { Chamada } from "../fontes/declaracoes/chamada";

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
            ['"Arquivo"', '', '0'], // Maiúsculas e minúsculas são diferentes.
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
});
