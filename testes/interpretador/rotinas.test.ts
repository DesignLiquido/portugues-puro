import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { ChamadaDecisor } from "../../fontes/construtos/chamada-decisor";
import { Chamada } from "../../fontes/declaracoes/chamada";
import { DefinicaoRotina } from "../../fontes/declaracoes/rotina";
import { Preserve } from "../../fontes/declaracoes/preserve";

describe('Rotinas', () => {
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

    function erroSintatico(linhas: string[]): string {
        const simbolos = lexador.mapear(linhas).simbolos;
        try {
            avaliadorSintatico.analisar(simbolos);
        } catch (erro: any) {
            return erro.message;
        }
        throw new Error('Esperado um erro sintático.');
    }

    describe('Cabeçalhos', () => {
        it('Parâmetros são introduzidos por artigos indefinidos; o resto são palavras fixas', () => {
            const [rotina] = analisar([
                'Rotina para que se delimite um número para um segundo número e um terceiro número:',
                '  Retorne.'
            ]);
            expect(rotina).toBeInstanceOf(DefinicaoRotina);
            expect(rotina.eFuncao).toBe(false);
            expect(rotina.cabecalhos[0].unidades).toEqual([
                { tipo: 'palavra', lexema: 'delimite' },
                { tipo: 'parametro', parametro: { nome: 'número', tipo: 'número' } },
                { tipo: 'palavra', lexema: 'para' },
                { tipo: 'parametro', parametro: { nome: 'segundo número', tipo: 'segundo número' } },
                { tipo: 'palavra', lexema: 'e' },
                { tipo: 'parametro', parametro: { nome: 'terceiro número', tipo: 'terceiro número' } },
            ]);
            expect(rotina.corpo).toHaveLength(1);
        });

        it.each([
            'Rotina para que se pule:',
            'Procedimento para que se pule:',
            'Para que se pule:',
        ])('"%s"', (cabecalho) => {
            const [rotina] = analisar([cabecalho, '  Escreva "x".']);
            expect(rotina).toBeInstanceOf(DefinicaoRotina);
        });

        it('Funções: "Função para que se determine se ..."', () => {
            const [funcao] = analisar([
                'Função para que se determine se uma caixa está dentro de uma segunda caixa:',
                '  Diga sim.'
            ]);
            expect(funcao.eFuncao).toBe(true);
            expect(funcao.cabecalhos[0].unidades.map((u: any) => u.lexema ?? u.parametro.nome)).toEqual([
                'caixa', 'está', 'dentro', 'de', 'segunda caixa'
            ]);
        });

        it('Cabeçalhos alternativos separados por ";"', () => {
            const [rotina] = analisar([
                'Rotina para que se dobre um número;',
                'Rotina para que se duplique um número:',
                '  Multiplique o número por 2.'
            ]);
            expect(rotina.cabecalhos).toHaveLength(2);
        });

        it('O corpo é formado pelas linhas indentadas; a primeira linha sem indentação volta ao programa', () => {
            const declaracoes = analisar([
                'Rotina para que se cumprimente:',
                '  Escreva "olá";',
                '  Escreva "tudo bem?".',
                'Escreva "fim".'
            ]);
            expect(declaracoes).toHaveLength(2);
            expect(declaracoes[0].corpo).toHaveLength(2);
        });

        it('Corpo na mesma linha do cabeçalho', () => {
            const declaracoes = analisar(['Rotina para que se cumprimente: Escreva "olá".', 'Cumprimente.']);
            expect(declaracoes[0].corpo).toHaveLength(1);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
        });
    });

    describe('Chamadas', () => {
        it('Chamadas podem vir antes da definição', () => {
            const declaracoes = analisar(['Cumprimente.', 'Rotina para que se cumprimente:', '  Escreva "olá".']);
            expect(declaracoes[0]).toBeInstanceOf(Chamada);
        });

        it('Argumentos na ordem dos parâmetros, inclusive expressões e possessivos', () => {
            const [, chamada] = analisar([
                'Rotina para que se delimite um número para um segundo número e um terceiro número:',
                '  Retorne.',
                'Delimite a largura desta caixa para 1 mais 1 e a contagem.'
            ]);
            const argumentos = chamada.candidatos[0].argumentos;
            expect(argumentos).toHaveLength(3);
            expect(argumentos[0].campo).toBe('largura');
            expect(argumentos[1].operador).toBe('mais');
            expect(argumentos[2].nome).toBe('contagem');
        });

        it('Contrações correspondem a preposição + artigo: "desse anterior" -> "de um número"', () => {
            const [, chamada] = analisar([
                'Rotina para que se calcule o fatorial de um número:',
                '  Retorne.',
                'Calcule o fatorial desse anterior.'
            ]);
            expect(chamada).toBeInstanceOf(Chamada);
            expect(chamada.candidatos[0].argumentos[0].nome).toBe('anterior');
        });

        it('"de o" corresponde a "de um"', () => {
            const [, chamada] = analisar([
                'Rotina para que se calcule o fatorial de um número:',
                '  Retorne.',
                'Calcule o fatorial de o anterior.'
            ]);
            expect(chamada).toBeInstanceOf(Chamada);
            expect(chamada.candidatos[0].argumentos[0].nome).toBe('anterior');
        });

        it('Como no original, "do", "da", "dos" e "das" não são decompostas: fazem parte de nomes', () => {
            const mensagem = erroSintatico([
                'Rotina para que se calcule o fatorial de um número:',
                '  Retorne.',
                'Calcule o fatorial do anterior.'
            ]);
            expect(mensagem).toContain('nenhuma rotina corresponde a "Calcule o fatorial do anterior"');
        });

        it('"ao" corresponde a "para um"', () => {
            const [, chamada] = analisar([
                'Rotina para que se envie uma mensagem para um destinatário:',
                '  Retorne.',
                'Envie "oi" ao destinatário.'
            ]);
            expect(chamada.candidatos[0].argumentos[1].nome).toBe('destinatário');
        });

        it('No cabeçalho, o parâmetro termina antes da palavra que precede outro parâmetro', () => {
            const [rotina] = analisar(['Rotina para que se obtenha um byte de uma caixa de texto:', '  Retorne.']);
            expect(rotina.cabecalhos[0].parametros.map((p: any) => p.nome)).toEqual(['byte', 'caixa de texto']);
        });

        it('Na chamada, a palavra fixa seguinte encerra o nome do argumento, inclusive como contração', () => {
            const [, chamada] = analisar([
                'Rotina para que se obtenha um byte de uma string:',
                '  Retorne.',
                'Obtenha o caractere dessa string.'
            ]);
            expect(chamada.candidatos[0].argumentos.map((a: any) => a.nome)).toEqual(['caractere', 'string']);
        });

        it('Rotinas podem usar verbos da linguagem; se a frase não corresponder, vale o comando da linguagem', () => {
            const declaracoes = analisar([
                'Rotina para que se escreva um número em dobro:',
                '  Escreva o número vezes 2.',
                'Escreva 5 em dobro.',
                'Escreva 5.'
            ]);
            expect(declaracoes[1]).toBeInstanceOf(Chamada);
            expect(declaracoes[2]).not.toBeInstanceOf(Chamada);
        });

        it('Funções em condições, com "for"/"estiver" e "não"', () => {
            const [, se] = analisar([
                'Função para que se determine se uma caixa está dentro de uma segunda caixa:',
                '  Diga sim.',
                'Se a caixa não estiver dentro dessa segunda caixa, retorne.'
            ]);
            expect(se.condicao).toBeInstanceOf(ChamadaDecisor);
            expect(se.condicao.negada).toBe(true);
        });
    });

    describe('Execução', () => {
        it('Um nome com artigo indefinido em uma rotina é da rotina, mesmo que o programa tenha um igual', async () => {
            const saidas = await executar([
                'Rotina para que se conte:',
                '  Atribua 0 para um total.',
                '  Adicione 1 ao total.',
                '  Escreva o total.',
                '  Adicione 1 ao contador.',
                'Atribua 10 para um total.',
                'Atribua 0 para um contador.',
                'Conte.',
                'Conte.',
                'Escreva o total.',
                'Escreva o contador.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['1', '1', '10', '2']);
        });

        it('Rotina da biblioteca padrão original, sem alterações', async () => {
            const saidas = await executar([
                'Rotina para que se delimite um número para um segundo número e um terceiro número:',
                '  Se o número for menor do que o segundo número,',
                '    Atribua o segundo número ao número;',
                '    Retorne.',
                '  Se o número for maior do que o terceiro número,',
                '    Atribua o terceiro número ao número.',
                '',
                'Atribua 150 para um valor.',
                'Delimite o valor para 1 e 100.',
                'Escreva o valor.',
                'Atribua -5 para um outro valor.',
                'Delimite o outro valor para 1 e 100.',
                'Escreva o outro valor.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['100', '1']);
        });

        it('Parâmetros são passados por referência, inclusive campos', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com uma largura.',
                'Uma largura é um número.',
                'Rotina para que se duplique um número:',
                '  Multiplique o número por 2.',
                'Atribua 3 para um valor.',
                'Duplique o valor.',
                'Atribua 10 à largura desta caixa.',
                'Duplique a largura desta caixa.',
                'Escreva o valor.',
                'Escreva a largura desta caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['6', '20']);
        });

        it('Valores literais e expressões são cópias', async () => {
            const saidas = await executar([
                'Rotina para que se mostre o dobro de um número:',
                '  Multiplique o número por 2;',
                '  Escreva o número.',
                'Atribua 4 para um valor.',
                'Mostre o dobro desse valor mais 1.',
                'Escreva o valor.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['10', '4']);
        });

        it('Cabeçalhos alternativos executam o mesmo corpo', async () => {
            const saidas = await executar([
                'Rotina para que se dobre um número;',
                'Rotina para que se duplique um número:',
                '  Multiplique o número por 2.',
                'Atribua 1 para um valor.',
                'Dobre o valor.',
                'Duplique o valor.',
                'Escreva o valor.',
            ]);
            expect(saidas).toEqual(['4']);
        });

        it('Funções decidem sim ou não', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com uma coordenada X1 e uma coordenada X2.',
                'Uma coordenada é um número.',
                'Função para que se determine se uma caixa está dentro de uma segunda caixa:',
                '  Se a coordenada X1 desta caixa for menor do que a coordenada X1 desta segunda caixa, diga não.',
                '  Se a coordenada X2 desta caixa for maior do que a coordenada X2 desta segunda caixa, diga não.',
                '  Diga sim.',
                'Atribua 2 à coordenada X1 desta caixa.',
                'Atribua 8 à coordenada X2 desta caixa.',
                'Atribua 10 à coordenada X2 desta segunda caixa.',
                'Se a caixa estiver dentro dessa segunda caixa, escreva "dentro".',
                'Se a segunda caixa estiver dentro dessa caixa, escreva "errado".',
                'Se a segunda caixa não estiver dentro dessa caixa, escreva "fora".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['dentro', 'fora']);
        });

        it('Funções sem "Diga" decidem não', async () => {
            const saidas = await executar([
                'Função para que se determine se um número é especial:',
                '  Escreva "verificando".',
                'Se 5 for especial, escreva "sim".',
            ]);
            expect(saidas).toEqual(['verificando']);
        });

        it('Rotinas com o mesmo cabeçalho são escolhidas pelo tipo dos valores', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com uma largura.',
                'Rotina para que se descreva um número:',
                '  Escreva "número".',
                'Rotina para que se descreva uma string:',
                '  Escreva "texto".',
                'Rotina para que se descreva uma caixa:',
                '  Escreva "caixa".',
                'Descreva 5.',
                'Descreva "oi".',
                'Descreva a caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['número', 'texto', 'caixa']);
        });

        it('Recursão', async () => {
            const saidas = await executar([
                'Rotina para que se calcule o fatorial de um número usando um resultado:',
                '  Se o número for menor ou igual a 1, atribua 1 ao resultado; retorne.',
                '  Atribua o número menos 1 para um anterior.',
                '  Calcule o fatorial desse anterior usando o resultado.',
                '  Multiplique o resultado pelo número.',
                'Atribua 0 para um total.',
                'Calcule o fatorial de 5 usando o total.',
                'Escreva o total.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['120']);
        });

        it('Repetições dentro de rotinas; "Pare" segue para depois do último "Reitere" da rotina', async () => {
            const saidas = await executar([
                'Rotina para que se conte até um limite:',
                '  Atribua 0 para um contador.',
                '  Itere.',
                '    Adicione 1 ao contador.',
                '    Se o contador for maior do que o limite, pare.',
                '    Escreva o contador.',
                '  Reitere.',
                '  Escreva "contei".',
                'Conte até 2.',
                'Escreva "fim".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['1', '2', 'contei', 'fim']);
        });

        it('"Retorne" encerra só a rotina', async () => {
            const saidas = await executar([
                'Rotina para que se saia cedo:',
                '  Escreva "a".',
                '  Retorne.',
                '  Escreva "b".',
                'Saia cedo.',
                'Escreva "c".',
            ]);
            expect(saidas).toEqual(['a', 'c']);
        });

        it('Conceitos criados dentro da rotina não existem fora dela', async () => {
            const saidas = await executar([
                'Rotina para que se prepare:',
                '  Atribua "interno" para um rascunho.',
                'Prepare.',
                'Se o rascunho for inexistente, escreva "isolado".',
            ]);
            expect(saidas).toEqual(['isolado']);
        });

        it('Uma rotina não enxerga os conceitos da rotina que a chamou', async () => {
            const saidas = await executar([
                'Rotina para que se chame a outra:',
                '  Atribua "local" para um rascunho.',
                '  Espie.',
                'Rotina para que se espie:',
                '  Se o rascunho for inexistente, escreva "não vejo".',
                'Chame a outra.',
            ]);
            expect(saidas).toEqual(['não vejo']);
        });

        it('Conceitos do programa principal são visíveis nas rotinas', async () => {
            const saidas = await executar([
                'Rotina para que se espie:',
                '  Escreva o segredo.',
                'Atribua "x" para um segredo.',
                'Espie.',
            ]);
            expect(saidas).toEqual(['x']);
        });

        it('Recursão infinita é interrompida pelo limite de chamadas aninhadas', async () => {
            interpretador.limiteChamadasAninhadas = 50;
            await executar([
                'Rotina para que se repita um número:',
                '  Repita o número.',
                'Repita 1.',
            ]);
            expect(interpretador.erros.length).toBeGreaterThan(0);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/Limite de 50 chamadas aninhadas/);
        });
    });

    describe('Nomes de parâmetros', () => {
        it('Um parâmetro que começa por um tipo conhecido termina no tipo', () => {
            const [, rotina] = analisar([
                'Uma caixa é uma estrutura com uma largura.',
                'Rotina para que se centralize uma caixa dentro de uma segunda caixa:',
                '  Retorne.'
            ]);
            expect(rotina.cabecalhos[0].parametros.map((p: any) => p.nome)).toEqual(['caixa', 'segunda caixa']);
            expect(rotina.cabecalhos[0].unidades.map((u: any) => u.lexema ?? u.parametro.nome)).toEqual([
                'centralize', 'caixa', 'dentro', 'de', 'segunda caixa'
            ]);
        });

        it('Tipos primitivos também delimitam o parâmetro: "um número decimal dentro de" -> "número"', () => {
            const [rotina] = analisar(['Rotina para que se mostre um número decimal dentro de uma string:', '  Retorne.']);
            expect(rotina.cabecalhos[0].parametros.map((p: any) => p.nome)).toEqual(['número', 'string']);
        });

        it('No fim do cabeçalho, o nome fica inteiro, como o corpo o chama: "uma cor vívida:"', async () => {
            const [rotina] = analisar(['Rotina para que se mostre um número decimal:', '  Retorne.']);
            expect(rotina.cabecalhos[0].parametros.map((p: any) => p.nome)).toEqual(['número decimal']);

            const saidas = await executar([
                'Uma cor é um número.',
                'Rotina para que se mostre uma cor vívida:',
                '  Escreva esta cor vívida.',
                'Mostre 7.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['7']);
        });

        it('O tipo conhecido mais longo vence: "uma caixa de texto"', () => {
            const [, , rotina] = analisar([
                'Uma caixa é uma estrutura com uma largura.',
                'Uma caixa de texto é uma caixa.',
                'Rotina para que se limpe uma caixa de texto:',
                '  Retorne.'
            ]);
            expect(rotina.cabecalhos[0].parametros.map((p: any) => p.nome)).toEqual(['caixa de texto']);
        });

        it('O corpo usa o nome delimitado do parâmetro', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com uma posição.',
                'Uma posição é um número.',
                'Rotina para que se alinhe uma caixa dentro de uma segunda caixa:',
                '  Atribua a posição desta segunda caixa à posição desta caixa.',
                'Atribua 5 à posição desta segunda caixa.',
                'Alinhe a caixa dentro dessa segunda caixa.',
                'Escreva a posição desta caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['5']);
        });
    });

    describe('Qualificadores', () => {
        it('Fazem parte do cabeçalho', () => {
            const [rotina] = analisar([
                'Rotina para que se obtenha um byte desde uma string (regressivamente):',
                '  Retorne.'
            ]);
            expect(rotina.cabecalhos[0].unidades.at(-1)).toEqual({ tipo: 'qualificador', texto: 'regressivamente' });
        });

        it('Distinguem rotinas com a mesma frase', async () => {
            const saidas = await executar([
                'Uma caixa é uma estrutura com uma posição X e uma posição Y.',
                'Uma posição é um número.',
                'Rotina para que se centralize uma caixa dentro de uma segunda caixa (horizontalmente):',
                '  Atribua a posição X desta segunda caixa à posição X desta caixa.',
                'Rotina para que se centralize uma caixa dentro de uma segunda caixa (verticalmente):',
                '  Atribua a posição Y desta segunda caixa à posição Y desta caixa.',
                'Atribua 5 à posição X desta segunda caixa.',
                'Atribua 7 à posição Y desta segunda caixa.',
                'Centralize a caixa dentro dessa segunda caixa (horizontalmente).',
                'Escreva a caixa.',
                'Centralize a caixa dentro dessa segunda caixa (verticalmente).',
                'Escreva a caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"posição x":5,"posição y":0}', '{"posição x":5,"posição y":7}']);
        });

        it('A comparação ignora maiúsculas e espaços extras', async () => {
            const saidas = await executar([
                'Rotina para que se pule (bem alto):',
                '  Escreva "pulei".',
                'Pule (  Bem   ALTO ).',
            ]);
            expect(saidas).toEqual(['pulei']);
        });

        it('Em funções usadas como condição', async () => {
            const saidas = await executar([
                "Função para que se determine se um texto é um possessivo (tipo 1 - 's):",
                `  Se o texto for "'s", diga sim.`,
                '  Diga não.',
                `Se "'s" for um possessivo (tipo 1 - 's), escreva "possessivo".`,
                `Se "x" não for um possessivo (tipo 1 - 's), escreva "não".`,
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['possessivo', 'não']);
        });

        it('No meio do cabeçalho', async () => {
            const saidas = await executar([
                'Rotina para que se mova um número (devagar) para um segundo número:',
                '  Atribua o segundo número ao número.',
                'Atribua 1 para um valor.',
                'Mova o valor (devagar) para 9.',
                'Escreva o valor.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['9']);
        });

        it('Chamada com qualificador diferente não corresponde', () => {
            expect(erroSintatico([
                'Rotina para que se pule (alto):',
                '  Escreva "x".',
                'Pule (baixo).',
            ])).toMatch(/nenhuma rotina corresponde a "Pule \(baixo\)"/);
        });

        it('Chamada sem o qualificador do cabeçalho não corresponde', () => {
            expect(erroSintatico([
                'Rotina para que se pule (alto):',
                '  Escreva "x".',
                'Pule.',
            ])).toMatch(/nenhuma rotina corresponde a "Pule"/);
        });

        it('Qualificador fora de uma chamada de rotina gera erro', () => {
            expect(erroSintatico(['Escreva "x" (alto).'])).toMatch(
                /Qualificadores só podem aparecer em cabeçalhos de rotinas e nas chamadas a elas/
            );
        });
    });

    describe('Campos de referência', () => {
        it('"(referência)" marca o campo', () => {
            const [estrutura] = analisar([
                'Uma pessoa é uma estrutura com',
                '  um nome,',
                '  uma pessoa denominada cônjuge (referência) e',
                '  um próximo nó (Referência).'
            ]);
            expect(estrutura.campos).toEqual([
                { nome: 'nome' },
                { nome: 'cônjuge', tipo: 'pessoa', referencia: true },
                { nome: 'próximo nó', referencia: true },
            ]);
        });

        it('Outros qualificadores em campos geram erro', () => {
            expect(erroSintatico(['Uma pessoa é uma estrutura com um nome (alto).'])).toMatch(
                /O único aceito é "\(referência\)"/
            );
        });

        it('Referências começam inexistentes, e uma estrutura pode referenciar a si mesma', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor e um próximo nó (referência).',
                'Um valor é um número.',
                'Escreva o nó.',
                'Se o próximo nó deste nó for inexistente, escreva "vazio".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"valor":0,"próximo nó":null}', 'vazio']);
        });

        it('Atribuir a uma referência guarda a própria estrutura, não uma cópia', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor e um próximo nó (referência).',
                'Um valor é um número.',
                'Atribua o segundo nó ao próximo nó deste nó.',
                'Atribua 20 ao valor deste segundo nó.',
                'Escreva o valor deste próximo nó deste nó.',
                'Atribua 30 ao valor deste próximo nó deste nó.',
                'Escreva o valor deste segundo nó.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['20', '30']);
        });

        it('Campos que não são referências continuam guardando cópias', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor.',
                'Uma caixa é uma estrutura com um nó.',
                'Um valor é um número.',
                'Atribua o segundo nó ao nó desta caixa.',
                'Atribua 20 ao valor deste segundo nó.',
                'Escreva o valor deste nó desta caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['0']);
        });

        it('Copiar a estrutura dona copia a referência, e não a estrutura referenciada', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor e um próximo nó (referência).',
                'Um valor é um número.',
                'Atribua o segundo nó ao próximo nó deste nó.',
                'Atribua o nó para uma cópia.',
                'Atribua 9 ao valor deste segundo nó.',
                'Escreva o valor deste próximo nó desta cópia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['9']);
        });

        it('Lista encadeada percorrida por uma rotina', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor e um próximo nó (referência).',
                'Um valor é um número.',
                'Rotina para que se some os valores a partir de um nó usando um total:',
                '  Atribua o nó para um atual.',
                '  Itere.',
                '    Adicione o valor deste atual ao total.',
                '    Se o próximo nó deste atual for inexistente, pare.',
                '    Atribua o próximo nó deste atual ao atual.',
                '  Reitere.',
                'Atribua 1 ao valor deste nó.',
                'Atribua 2 ao valor deste segundo nó.',
                'Atribua 3 ao valor deste terceiro nó.',
                'Atribua o segundo nó ao próximo nó deste nó.',
                'Atribua o terceiro nó ao próximo nó deste segundo nó.',
                'Atribua 0 para um total.',
                'Some os valores a partir desse nó usando o total.',
                'Escreva o total.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['6']);
        });

        it('Ciclos: escrever não entra em repetição sem fim, e a comparação usa a identidade', async () => {
            const saidas = await executar([
                'Um nó é uma estrutura com um valor e um próximo nó (referência).',
                'Um valor é um número.',
                'Atribua o nó ao próximo nó deste nó.',
                'Escreva o nó.',
                'Se o próximo nó deste nó for o nó, escreva "mesmo nó".',
                'Atribua o nó para uma cópia.',
                'Se a cópia for o nó, escreva "iguais".',
                'Atribua o segundo nó ao próximo nó desta cópia.',
                'Se a cópia não for o nó, escreva "diferentes".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"valor":0,"próximo nó":"(referência a nó)"}', 'mesmo nó', 'iguais', 'diferentes']);
        });

        it('Acessar um campo através de uma referência inexistente gera erro', async () => {
            await executar([
                'Uma pessoa é uma estrutura com um nome e uma pessoa denominada cônjuge (referência).',
                'Escreva o nome deste cônjuge desta pessoa.',
            ]);
            expect(interpretador.erros.length).toBeGreaterThan(0);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                '"cônjuge" é inexistente, então não possui o campo "nome". Atribua uma estrutura a "cônjuge" antes de usá-lo.'
            );
        });

        it('Estruturas que contêm a si mesmas sem "(referência)" continuam gerando erro', async () => {
            await executar([
                'Um nó é uma estrutura com um valor e um próximo nó.',
                'Um próximo nó é um nó.',
                'Escreva o nó.',
            ]);
            expect(interpretador.erros.length).toBeGreaterThan(0);
            expect(interpretador.erros[0].erroInterno.message).toMatch(/contém a si mesma/);
        });
    });

    describe('Erros', () => {
        it.each([
            [['Pinte a caixa.'], /nenhuma rotina corresponde a "Pinte a caixa"/],
            [['Diga sim.'], /"Diga" só pode ser usado dentro de uma função/],
            [['Função para que se determine se um número é grande:', '  Retorne.'], /Funções terminam com "Diga sim."/],
            [['Rotina para que se pule:', 'Escreva "x".'], /não tem corpo/],
            [['Rotina para que se pule', '  Escreva "x".'], /Esperado ":"/],
            [['Rotina para que se some um número e um número:', '  Retorne.'], /dois parâmetros chamados "número"/],
            [['Rotina para que se pule:', '  Uma caixa é um número.'], /Definições de tipos não podem ficar dentro de rotinas/],
            [['Rotina para que se pule;', 'Escreva "x".'], /Esperado outro cabeçalho/],
        ])('%j', (linhas, mensagem) => {
            expect(erroSintatico(linhas)).toMatch(mensagem);
        });

        it('"Esperado \\":\\"" aponta para a linha do cabeçalho', () => {
            const simbolos = lexador.mapear(['Rotina para que se pule', '  Escreva "x".']).simbolos;
            try {
                avaliadorSintatico.analisar(simbolos);
            } catch (erro: any) {
                expect(erro.simbolo.linha).toBe(1);
            }
        });
    });

    describe('Preserve', () => {
        const fracao = [
            'Uma fração é uma estrutura com um numerador e um denominador.',
            'Um numerador é um número.',
            'Um denominador é um número.',
        ];

        it.each(['Preserve', 'Isole', 'Conserve'])('"%s o número." dentro de uma rotina', (verbo) => {
            const [rotina] = analisar([
                'Rotina para que se mostre um número:',
                `  ${verbo} o número.`,
            ]);
            expect(rotina.corpo[0]).toBeInstanceOf(Preserve);
            expect(rotina.corpo[0].parametro.nome).toBe('número');
        });

        it('As alterações à cópia não chegam a quem chamou', async () => {
            const saidas = await executar([
                'Função para que se determine se um número é ímpar:',
                '  Preserve o número.',
                '  Itere.',
                '    Se o número for menor do que 2, pare.',
                '    Subtraia 2 desde o número.',
                '  Reitere.',
                '  Se o número for 1, diga sim.',
                '  Diga não.',
                'Atribua 7 para um valor.',
                'Se o valor for ímpar, escreva "ímpar".',
                'Escreva o valor.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['ímpar', '7']);
        });

        it('Estruturas são copiadas, e o original continua acessível', async () => {
            const saidas = await executar([
                ...fracao,
                'Rotina para que se teste uma fração:',
                '  Preserve a fração.',
                '  Atribua 99 para o numerador desta fração.',
                '  Escreva o numerador desta fração.',
                '  Escreva o numerador desta fração original.',
                '  Atribua 5 para o denominador desta fração original.',
                'Atribua 3 para o numerador desta fração.',
                'Teste a fração.',
                'Escreva a fração.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['99', '3', '{"numerador":3,"denominador":5}']);
        });

        it('Campos passados como argumentos também são protegidos', async () => {
            const saidas = await executar([
                ...fracao,
                'Rotina para que se dobre um número:',
                '  Preserve o número.',
                '  Multiplique o número por 2.',
                '  Escreva o número.',
                'Atribua 4 para o numerador desta fração.',
                'Dobre o numerador desta fração.',
                'Escreva o numerador desta fração.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['8', '4']);
        });

        it('Executado de novo, recomeça a cópia a partir do original', async () => {
            const saidas = await executar([
                'Rotina para que se teste um número:',
                '  Preserve o número.',
                '  Atribua 0 para um passo.',
                '  Itere.',
                '    Adicione 1 ao passo.',
                '    Se o passo for 3, pare.',
                '    Subtraia 1 desde o número.',
                '    Escreva o número.',
                '    Preserve o número.',
                '  Reitere.',
                'Atribua 10 para um valor.',
                'Teste o valor.',
                'Escreva o valor.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['9', '9', '10']);
        });

        it.each([
            [['Preserve o número.'], /só pode ser usado dentro de rotinas/],
            [['Rotina para que se teste um número:', '  Preserve o total.'], /"total" não é um parâmetro desta rotina\. Os parâmetros são: "número"\./],
            [['Rotina para que se teste:', '  Preserve o total.'], /Esta rotina não tem parâmetros\./],
            [['Rotina para que se teste uma fração:', '  Preserve o numerador desta fração.'], /protege um parâmetro inteiro, e não um campo\. Proteja o parâmetro que contém o campo: "fração"\./],
            [['Rotina para que se teste um número:', '  Se o número for 1, preserve o número.'], /não pode ser usado dentro de uma condição/],
        ])('Erro: %j', (linhas, erro) => {
            expect(erroSintatico(linhas)).toMatch(erro);
        });
    });

    describe('Rotina principal', () => {
        it('"execute o programa" é executada automaticamente, depois das declarações de alto nível', async () => {
            const saidas = await executar([
                'Escreva "antes".',
                'Rotina para que se execute o programa:',
                '  Escreva "principal".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['antes', 'principal']);
        });

        it('Com a rotina principal, a indentação não encerra o corpo: só um cabeçalho, um tipo ou uma global', async () => {
            const saidas = await executar([
                'Rotina para que se cumprimente:',
                'Escreva "olá".',
                'Uma contagem é um número.',
                'Rotina para que se execute o programa:',
                'Cumprimente.',
                'Atribua 3 para uma contagem.',
                'Escreva a contagem.',
                'O fatorial é um número.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['olá', '3']);
        });

        it('O exemplo do fatorial, como no original', async () => {
            const saidas = await executar([
                'O fatorial é um número.',
                '',
                'Rotina para que se calcule o fatorial de um número:',
                '  Atribua 1 para o fatorial.',
                '  Se o número for menor do que 2, retorne.',
                '  Atribua 2 para um número denominado contador.',
                '  Itere.',
                '    Multiplique o fatorial pelo contador.',
                '    Adicione 1 ao contador.',
                '    Se o contador for maior do que o número, pare.',
                '  Reitere.',
                '',
                'Rotina para que se execute o programa:',
                '  Atribua 5 para um número denominado número.',
                '  Calcule o fatorial desse número.',
                '  Escreva o fatorial.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['120']);
        });

        it('Sem a rotina principal, o corpo termina no fim da indentação', async () => {
            const saidas = await executar([
                'Rotina para que se cumprimente:',
                '  Escreva "olá".',
                'Escreva "fora".',
            ]);
            expect(saidas).toEqual(['fora']);
        });

        it('Erro: chamar "execute o programa" no fim do código faria parte da própria rotina', () => {
            expect(erroSintatico([
                'Rotina para que se execute o programa:',
                '  Escreva "oi".',
                '',
                'Execute o programa.',
            ])).toContain('A rotina "execute o programa" é executada automaticamente e não deve ser chamada.');
        });
    });
});
