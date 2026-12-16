import { extrairCaracteresNomeados, gerarCodigo } from "../ferramentas/gerar-caracteres-nomeados";

describe('Gerador dos caracteres com nome', () => {
    const biblioteca = [
        'A quebra de linha [LF] é um byte igual a 10. \\Line Feed',
        'As aspas duplas são um byte igual a 34. \\"',
        'O Esc é um byte igual a 27.',
        '\\O ¥ é um byte igual a 165.',
        'O & comercial é um byte igual a 38.',
        'O símbolo do euro é um byte igual a 128.',
        'O caractere não usado é um byte igual a 129.',
        'A quebra de linha é um byte igual a 13.',
        'A quebra de linha é um byte igual a 10.',
        'Um número é um byte igual a 5 vezes 2.',
    ].join('\r\n');

    it('Extrai os nomes na ordem da biblioteca, em minúsculas, convertendo Windows-1252', () => {
        const { tabela } = extrairCaracteresNomeados(biblioteca);
        expect([...tabela]).toEqual([
            ['quebra de linha', '\n'],
            ['aspas duplas', '"'],
            ['esc', '\u001b'],
            ['símbolo do euro', '€'],
        ]);
    });

    it('Ignora símbolos, códigos sem caractere e nomes repetidos com outro código', () => {
        const { ignorados } = extrairCaracteresNomeados(biblioteca);
        expect(ignorados).toEqual([
            '& comercial',
            'caractere não usado (código 129 sem caractere)',
            'quebra de linha (repetido com outro código)',
        ]);
    });

    it('Escreve caracteres invisíveis e com escape como \\u', () => {
        const codigo = gerarCodigo(new Map([['quebra de linha', '\n'], ['barra invertida', '\\'], ['apóstrofo', "'"], ['vírgula', ',']]));
        expect(codigo).toContain(`    'quebra de linha': '\\u000a',`);
        expect(codigo).toContain(`    'barra invertida': '\\u005c',`);
        expect(codigo).toContain(`    'apóstrofo': '\\u0027',`);
        expect(codigo).toContain(`    'vírgula': ',',`);
    });
});
