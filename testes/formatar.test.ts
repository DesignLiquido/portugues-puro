import { formatar } from "../fontes/ferramentas/formatar";

describe('Formatador', () => {
    const formatarLinhas = (linhas: string[]) => formatar(linhas.join('\n')).split('\n');

    it('Formata campos de estrutura, instruções, condicionais e laços', () => {
        expect(formatarLinhas([
            'Uma string é uma estrutura com um caractere inicial e um caractere final.',
            'Uma caixa é uma estrutura com um byte.',
            'Rotina para que se exemplifique:',
            'Se válido,',
            'Faça y;',
            'Faça z.',
            'Itere.',
            'Pare.',
            'Reitere.'
        ])).toEqual([
            'Uma string é uma estrutura com',
            '  um caractere inicial e',
            '  um caractere final.',
            '',
            'Uma caixa é uma estrutura com',
            '  um byte.',
            '',
            'Rotina para que se exemplifique:',
            '  Se válido,',
            '    Faça y;',
            '    Faça z.',
            '  Itere.',
            '    Pare.',
            '  Reitere.'
        ]);
    });

    it('Quebra contas com 4 operandos ou mais, com um recuo de continuação', () => {
        expect(formatarLinhas([
            'A quantidade é um byte.',
            'Rotina para que se exemplifique:',
            'Atribua 1 mais 2 menos 3 vezes 4 para a quantidade.',
            'Atribua "a" junto com "b" para a quantidade.',
            'Atribua 8 dividido por 2 para a quantidade.'
        ])).toEqual([
            'A quantidade é um byte.',
            'Rotina para que se exemplifique:',
            '  Atribua',
            '      1',
            '    mais',
            '      2',
            '    menos',
            '      3',
            '    vezes',
            '      4',
            '    para',
            '      a quantidade.',
            '  Atribua "a" junto com "b" para a quantidade.',
            '  Atribua 8 dividido por 2 para a quantidade.'
        ]);
    });

    it('Quebra os argumentos de "Processe" e preserva textos e observações', () => {
        const formatado = formatarLinhas([
            'A variável X é um byte.',
            'A variável Y é um byte.',
            'A variável Z é um byte.',
            'Rotina para que se exemplifique:',
            '\tProcesse "NomeBiblioteca" "NomeDaFunção" com a variável X e a variável Y e a variável Z retornando um byte denominado resultado. [Comentário e mais]',
            'Escreva "mais e menos vezes junto com retornando".'
        ]);

        expect(formatado).toEqual([
            'A variável X é um byte.',
            'A variável Y é um byte.',
            'A variável Z é um byte.',
            'Rotina para que se exemplifique:',
            '  Processe "NomeBiblioteca" "NomeDaFunção" com',
            '      a variável X e',
            '      a variável Y e',
            '      a variável Z',
            '    Retornando',
            '      um byte denominado resultado. [Comentário e mais]',
            '  Escreva "mais e menos vezes junto com retornando".'
        ]);
        expect(formatarLinhas(formatado)).toEqual(formatado);
    });

    it('Corrige recuos irregulares de campos e instruções', () => {
        expect(formatarLinhas([
            'Uma caixa é uma estrutura com',
            '\tUm byte denominado primeiro,',
            '       Um byte denominado segundo.',
            'Rotina para que se faça algo:',
            '       Retorne.'
        ])).toEqual([
            'Uma caixa é uma estrutura com',
            '  Um byte denominado primeiro,',
            '  Um byte denominado segundo.',
            '',
            'Rotina para que se faça algo:',
            '  Retorne.'
        ]);
    });

    it('Mantém numa linha só o "Se" com a instrução na mesma linha', () => {
        const codigo = [
            'Rotina para que se determine se uma string é algum ponteiro literal:',
            '  Se a string for "nulo", diga sim.',
            '  Diga não.'
        ];
        expect(formatarLinhas(codigo)).toEqual(codigo);
    });

    it('"Reitere." dentro de um bloco de "Se" fecha o bloco, não o laço', () => {
        const codigo = [
            'Rotina para que se exemplifique:',
            '  Itere.',
            '    Se o segmento final estiver em branco,',
            '      Pare.',
            '    Se o segmento inicial for igual ao subtexto,',
            '      Adicione 1 para o caractere inicial;',
            '      Reitere.',
            '    Atribua o resultado para a string.',
            '  Reitere.',
            '  Escreva "fim".'
        ];
        expect(formatarLinhas(codigo)).toEqual(codigo);
    });

    it('Preserva comentários de linha, sozinhos ou depois das instruções, e as linhas em branco', () => {
        const codigo = [
            '\\ Comentário no início.',
            'Uma contagem é um número. \\ inteiro',
            '',
            'Rotina para que se exemplifique:',
            '  \\ Comentário no corpo.',
            '  Atribua 1 para a contagem. \\ começa em 1',
            '',
            'Rotina para que se encerre:',
            '  Retorne.',
            ''
        ];
        expect(formatarLinhas(codigo)).toEqual(codigo);
    });

    it('Mantém os comentários de cada campo na linha do campo', () => {
        expect(formatarLinhas([
            'Uma caixa é uma estrutura com \\ medidas',
            '  uma largura, \\ em twips',
            '  uma altura.'
        ])).toEqual([
            'Uma caixa é uma estrutura com \\ medidas',
            '  uma largura, \\ em twips',
            '  uma altura.'
        ]);
    });

    it('Cabeçalhos alternativos ficam sem recuo, e uma declaração sem recuo encerra o corpo', () => {
        expect(formatarLinhas([
            'Rotina para que se some um número a outro número;',
            'Rotina para que se adicione um número a outro número:',
            'Retorne.',
            'Uma caixa é uma estrutura com uma largura e uma altura.'
        ])).toEqual([
            'Rotina para que se some um número a outro número;',
            'Rotina para que se adicione um número a outro número:',
            '  Retorne.',
            'Uma caixa é uma estrutura com',
            '  uma largura e',
            '  uma altura.'
        ]);
    });

    it('Mantém as quebras de linha "\\r\\n"', () => {
        expect(formatar('Rotina para que se exemplifique:\r\nRetorne.\r\n')).toBe('Rotina para que se exemplifique:\r\n  Retorne.\r\n');
    });
});
