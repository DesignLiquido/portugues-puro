import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Tipos base de estruturas', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;
    let interpretador: Interpretador;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
        interpretador = new Interpretador();
    });

    async function executar(linhas: string[]): Promise<string[]> {
        const saidas: string[] = [];
        interpretador.funcaoDeRetorno = (saida: string) => saidas.push(saida);
        const resultadoLexador = lexador.mapear(linhas);
        expect(resultadoLexador.erros).toHaveLength(0);
        await interpretador.interpretar(avaliadorSintatico.analisar(resultadoLexador.simbolos));
        return saidas;
    }

    const caixa = 'Uma caixa é uma estrutura com um número denominado largura.';
    const caixaArredondada = 'Uma caixa arredondada é uma caixa com um número denominado largura e um número denominado raio.';

    describe('Campos', () => {
        it('Sem campos próprios, o tipo copia os campos do tipo base', async () => {
            const saidas = await executar([
                'Um ponto é uma estrutura com um número denominado x e um número denominado y.',
                'Um ponto colorido é um ponto.',
                'Atribua 3 para o x deste ponto colorido.',
                'Escreva o ponto colorido.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"x":3,"y":0}']);
        });

        it('Com campos novos, o tipo herda os campos do tipo base e acrescenta os seus', async () => {
            const saidas = await executar([
                caixa,
                'Uma caixa colorida é uma caixa com uma string denominada cor.',
                'Atribua 3 para a largura desta caixa colorida.',
                'Atribua "azul" para a cor desta caixa colorida.',
                'Escreva a caixa colorida.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":3,"cor":"azul"}']);
        });

        it('Um campo com o nome de um campo do tipo base fica na posição dele, com a nova declaração', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com um número denominado código e um número denominado peso.',
                'Uma ficha nomeada é uma ficha com uma string denominada nome e uma string denominada código.',
                'Escreva a ficha nomeada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"código":"","peso":0,"nome":""}']);
        });

        it('Campos que correspondem, um a um, aos tipos do tipo base são uma sobreposição, como no compilador original', async () => {
            const saidas = await executar([
                'Um par de números é uma estrutura com um número denominado número X e um número denominado número Y.',
                'Uma localização é um par de números com um número denominado coordenada X e um número denominado coordenada Y.',
                caixa,
                caixaArredondada,
                'Escreva a localização.',
                'Escreva a caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"coordenada x":0,"coordenada y":0}', '{"largura":0,"raio":0}']);
        });

        it('Com um campo só no tipo base, um campo novo do mesmo tipo é herança, não sobreposição', async () => {
            const saidas = await executar([
                'Uma etiqueta é uma estrutura com uma string denominada texto.',
                'Uma etiqueta datada é uma etiqueta com uma string denominada data.',
                'Uma tarefa é uma lista com uma string denominada título.',
                'Uma tarefa datada é uma tarefa com uma string denominada prazo.',
                'Crie uma tarefa datada.',
                'Escreva a etiqueta datada.',
                'Escreva a tarefa datada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"texto":"","data":""}', '{"título":"","prazo":""}']);
        });

        it('Se algum campo repete o nome do campo do tipo base na mesma posição, é herança, não sobreposição', async () => {
            const saidas = await executar([
                'Um ponto é uma estrutura com um número denominado x e um número denominado y.',
                'Um ponto marcado é um ponto com um número denominado x e um número denominado marca.',
                'Escreva o ponto marcado.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"x":0,"y":0,"marca":0}']);
        });

        it('A herança vale em cadeia e com o tipo base definido depois', async () => {
            const saidas = await executar([
                'Uma caixa enfeitada é uma caixa colorida com uma string denominada enfeite.',
                'Uma caixa colorida é uma caixa com uma string denominada cor.',
                caixa,
                'Escreva a caixa enfeitada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":0,"cor":"","enfeite":""}']);
        });

        it('Rotinas para o tipo base usam os campos herdados', async () => {
            const saidas = await executar([
                caixa,
                'Uma caixa colorida é uma caixa com uma string denominada cor.',
                'Rotina para que se meça uma caixa:',
                '  Escreva a largura desta caixa.',
                'Atribua 6 para a largura desta caixa colorida.',
                'Meça a caixa colorida.',
                'Atribua a caixa colorida para a caixa.',
                'Escreva a caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['6', '{"largura":6}']);
        });

        it('Variáveis globais com tipo próprio também herdam', async () => {
            const saidas = await executar([
                caixa,
                'A moldura padrão é uma caixa com uma string denominada cor.',
                'Escreva a moldura padrão.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":0,"cor":""}']);
        });

        it('Em cadeia, cada tipo copia os campos do seu tipo base', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Atribua 4 para o raio desta caixa macia.',
                'Escreva a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":0,"raio":4}']);
        });
    });

    describe('Rotinas', () => {
        it('Uma rotina para o tipo base aceita os tipos derivados, em qualquer nível', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Rotina para que se meça uma caixa:',
                '  Escreva a largura desta caixa.',
                'Atribua 7 para a largura desta caixa arredondada.',
                'Atribua 9 para a largura desta caixa macia.',
                'Meça a caixa arredondada.',
                'Meça a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['7', '9']);
        });

        it('Entre rotinas que aceitam os argumentos, vale a mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Rotina para que se desenhe uma caixa:',
                '  Escreva "caixa".',
                'Rotina para que se desenhe uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Desenhe a caixa.',
                'Desenhe a caixa arredondada.',
                'Desenhe a caixa macia.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['caixa', 'arredondada', 'arredondada']);
        });

        it('A ordem das rotinas não importa para a escolha da mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Rotina para que se desenhe uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Rotina para que se desenhe uma caixa:',
                '  Escreva "caixa".',
                'Desenhe a caixa.',
                'Desenhe a caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['caixa', 'arredondada']);
        });

        it('Funções também escolhem a mais específica', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Função para que se determine se uma caixa é redonda:',
                '  Diga não.',
                'Função para que se determine se uma caixa arredondada é redonda:',
                '  Diga sim.',
                'Se a caixa arredondada for redonda, escreva "redonda".',
                'Se a caixa não for redonda, escreva "quadrada".',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['redonda', 'quadrada']);
        });

        it('Uma rotina para o tipo derivado não aceita o tipo base', async () => {
            await executar([
                caixa,
                caixaArredondada,
                'Rotina para que se arredonde uma caixa arredondada:',
                '  Escreva "arredondada".',
                'Arredonde a caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(1);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                'A rotina "Rotina para que se arredonde uma caixa arredondada" espera uma caixa arredondada, e "caixa" é uma caixa.'
            );
        });

        it('O artigo das mensagens segue o gênero da definição do tipo', async () => {
            await executar([
                'Uma cor é uma estrutura com um número denominado matiz.',
                'Um sistema é uma estrutura com um número denominado versão.',
                'Rotina para que se pinte uma cor:',
                '  Escreva "pintado".',
                'Atribua 1 para a versão deste sistema.',
                'Pinte o sistema.',
            ]);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                'A rotina "Rotina para que se pinte uma cor" espera uma cor, e "sistema" é um sistema.'
            );
        });

        it('Valores de tipos simples também precisam ser aceitos pelos parâmetros', async () => {
            await executar([
                'Rotina para que se dobre um número:',
                '  Multiplique o número por 2.',
                'Atribua "dez" para uma string.',
                'Dobre a string.',
            ]);
            expect(interpretador.erros).toHaveLength(1);
            expect(interpretador.erros[0].erroInterno.message).toBe(
                'A rotina "Rotina para que se dobre um número" espera um número, e "string" é o texto "dez".'
            );
        });
    });

    describe('Atribuição', () => {
        it('Atribuir um tipo derivado a um conceito do tipo base mantém o tipo base', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Atribua 3 para a largura desta caixa arredondada.',
                'Atribua 5 para o raio desta caixa arredondada.',
                'Atribua a caixa arredondada para a caixa.',
                'Escreva a caixa.',
                'Escreva a caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":3}', '{"largura":3,"raio":5}']);
        });

        it('Os campos são copiados pela posição, como na cópia de memória do compilador original', async () => {
            const saidas = await executar([
                'Um par de números é uma estrutura com um número denominado número X e um número denominado número Y.',
                'Uma localização é um par de números com um número denominado coordenada X e um número denominado coordenada Y.',
                'Atribua 10 para a coordenada X desta localização.',
                'Atribua 20 para a coordenada Y desta localização.',
                'Atribua a localização para o par de números.',
                'Escreva o par de números.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"número x":10,"número y":20}']);
        });

        it('Um campo de tipo incompatível não é copiado e fica com o que o alvo já tinha', async () => {
            const saidas = await executar([
                'Uma ficha é uma estrutura com um número denominado código e um número denominado peso.',
                'Uma ficha nomeada é uma ficha com uma string denominada código.',
                'Atribua 5 para o código desta ficha.',
                'Atribua "abc" para o código desta ficha nomeada.',
                'Atribua 7 para o peso desta ficha nomeada.',
                'Atribua a ficha nomeada para a ficha.',
                'Escreva a ficha.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"código":5,"peso":7}']);
        });

        it('Vale também para campos de estruturas e para tipos derivados sem campos próprios', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Um desenho é uma estrutura com uma caixa denominada moldura.',
                'Atribua 4 para a largura desta caixa macia.',
                'Atribua 2 para o raio desta caixa macia.',
                'Atribua a caixa macia para a moldura deste desenho.',
                'Escreva a moldura deste desenho.',
                'Atribua a caixa macia para a segunda caixa arredondada.',
                'Escreva a segunda caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":4}', '{"largura":4,"raio":2}']);
        });

        it('O valor copiado não é compartilhado com a origem', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Atribua 3 para a largura desta caixa arredondada.',
                'Atribua a caixa arredondada para a caixa.',
                'Atribua 9 para a largura desta caixa arredondada.',
                'Escreva a largura desta caixa.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['3']);
        });

        it('Do tipo base para um tipo derivado, o alvo recebe os campos do valor e conserva os demais', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Atribua 5 para o raio desta caixa arredondada.',
                'Atribua 3 para a largura desta caixa.',
                'Atribua a caixa para a caixa arredondada.',
                'Escreva a caixa arredondada.',
                'Atribua 9 para a largura desta caixa.',
                'Escreva a largura desta caixa arredondada.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":3,"raio":5}', '3']);
        });

        it('Do tipo base para um tipo derivado em vários níveis, e para campos de estruturas', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Uma caixa macia é uma caixa arredondada.',
                'Um desenho é uma estrutura com uma caixa macia denominada moldura.',
                'Atribua 2 para o raio desta moldura deste desenho.',
                'Atribua 7 para a largura desta caixa.',
                'Atribua a caixa para a moldura deste desenho.',
                'Escreva a moldura deste desenho.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":7,"raio":2}']);
        });

        it('Do tipo base para um tipo derivado, os campos são copiados pela posição', async () => {
            const saidas = await executar([
                'Um par de números é uma estrutura com um número denominado número X e um número denominado número Y.',
                'Uma localização é um par de números com um número denominado coordenada X, um número denominado coordenada Y e uma string denominada rótulo.',
                'Atribua "origem" para o rótulo desta localização.',
                'Atribua 10 para o número X deste par de números.',
                'Atribua 20 para o número Y deste par de números.',
                'Atribua o par de números para a localização.',
                'Escreva a localização.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"coordenada x":10,"coordenada y":20,"rótulo":"origem"}']);
        });

        it('Conceitos sem tipo, ou do mesmo tipo, recebem o valor inteiro', async () => {
            const saidas = await executar([
                caixa,
                caixaArredondada,
                'Atribua 5 para o raio desta caixa arredondada.',
                'Atribua a caixa arredondada para a figura.',
                'Escreva a figura.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"largura":0,"raio":5}']);
        });
    });

    describe('Itens de lista', () => {
        const tarefa = 'Uma tarefa é uma lista com uma string denominada título e um número denominado prioridade.';

        it('Um item derivado herda os campos de dados e acrescenta os seus', async () => {
            const saidas = await executar([
                tarefa,
                'Uma tarefa urgente é uma tarefa com uma string denominada prazo.',
                'Crie uma tarefa urgente.',
                'Atribua "Pagar contas" para o título desta tarefa urgente.',
                'Atribua "hoje" para o prazo desta tarefa urgente.',
                'Escreva a tarefa urgente.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"título":"Pagar contas","prioridade":0,"prazo":"hoje"}']);
        });

        it('Itens derivados entram nas listas do tipo original, junto com os demais itens', async () => {
            const saidas = await executar([
                tarefa,
                'Uma tarefa urgente é uma tarefa com uma string denominada prazo.',
                'Crie uma tarefa.',
                'Atribua "Ler" para o título desta tarefa.',
                'Acrescente a tarefa para as tarefas.',
                'Crie uma tarefa urgente.',
                'Atribua "Pagar" para o título desta tarefa urgente.',
                'Acrescente a tarefa urgente para as tarefas.',
                'Atribua a primeira tarefa destas tarefas para uma atual.',
                'Escreva o título desta atual.',
                'Atribua a próxima tarefa desta atual para a atual.',
                'Escreva o título desta atual.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Ler', 'Pagar', '[{"título":"Ler","prioridade":0},{"título":"Pagar","prioridade":0,"prazo":""}]']);
        });

        it('Rotinas para o item original aceitam os itens derivados', async () => {
            const saidas = await executar([
                tarefa,
                'Uma tarefa urgente é uma tarefa com uma string denominada prazo.',
                'Rotina para que se anuncie uma tarefa:',
                '  Escreva o título desta tarefa.',
                'Crie uma tarefa urgente.',
                'Atribua "Pagar" para o título desta tarefa urgente.',
                'Anuncie a tarefa urgente.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['Pagar']);
        });

        it('Itens derivados de itens derivados, e com o tipo base definido depois', async () => {
            const saidas = await executar([
                'Uma tarefa crítica é uma tarefa urgente com um sinalizador denominado bloqueante.',
                'Uma tarefa urgente é uma tarefa com uma string denominada prazo.',
                tarefa,
                'Crie uma tarefa crítica.',
                'Acrescente a tarefa crítica para as tarefas.',
                'Escreva a tarefa crítica.',
                'Escreva as tarefas.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual([
                '{"título":"","prioridade":0,"prazo":"","bloqueante":false}',
                '[{"título":"","prioridade":0,"prazo":"","bloqueante":false}]',
            ]);
        });

        it('A sobreposição também vale para itens', async () => {
            const saidas = await executar([
                tarefa,
                'Uma nota é uma tarefa com uma string denominada texto e um número denominado ordem.',
                'Crie uma nota.',
                'Escreva a nota.',
            ]);
            expect(interpretador.erros).toHaveLength(0);
            expect(saidas).toEqual(['{"texto":"","ordem":0}']);
        });
    });
});
