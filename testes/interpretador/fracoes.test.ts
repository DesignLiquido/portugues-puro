import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Frações literais', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos, erros } = new Lexador().mapear(linhas);
        expect(erros).toEqual([]);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
    };

    const mensagemDeErro = () => interpretador.erros[0]?.erroInterno?.message;

    // Como na biblioteca original.
    const fracao = [
        'Uma fração é uma estrutura com',
        '  Um número denominado numerador e',
        '  Um número denominado denominador.',
        'Uma proporção é uma fração.',
    ];

    it('Vale o quociente onde se espera um número', async () => {
        await executar(['Escreva 1/4.', 'Escreva 3 vezes 1/2.', 'Atribua -1/4 para um número.', 'Escreva o número.']);
        expect(saidas).toEqual(['0.25', '1.5', '-0.25']);
    });

    it('Vira uma fração quando passada a um parâmetro fração', async () => {
        await executar([
            ...fracao,
            'Rotina para que se vire para uma fração:',
            '  Escreva o numerador desta fração.',
            '  Escreva o denominador desta fração.',
            'Vire para 1/32.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['1', '32']);
    });

    it('Prefere o parâmetro fração ao parâmetro número', async () => {
        await executar([
            ...fracao,
            'Um degrau é um número.',
            'Rotina para que se vire uns degraus:',
            '  Escreva "degraus".',
            'Rotina para que se vire uma fração:',
            '  Escreva "fração".',
            'Vire 1/4.',
            'Vire 10.',
        ]);
        expect(saidas).toEqual(['fração', 'degraus']);
    });

    it('Aceita tipos derivados de fração como parâmetro', async () => {
        await executar([
            ...fracao,
            'Rotina para que se redimensione usando uma proporção:',
            '  Escreva o denominador desta proporção.',
            'Redimensione usando 3/4.',
        ]);
        expect(saidas).toEqual(['4']);
    });

    it('Usa a fração recebida em contas e comparações, como na biblioteca original', async () => {
        await executar([
            ...fracao,
            'Rotina para que se vire para uma fração:',
            '  Se a fração for 1/1, escreva "volta inteira"; retorne.',
            '  Escreva 3840 vezes a fração.',
            'Vire para 1/2.',
            'Vire para 1/1.',
            'Vire para 2/2.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['1920', 'volta inteira', 'volta inteira']);
    });

    it('Sem um tipo fração, a rotina recebe o número', async () => {
        await executar([
            'Um grau é um número.',
            'Rotina para que se vire uns graus:',
            '  Escreva os graus.',
            'Vire 1/4 graus.',
            'Vire 1/2.',
        ]);
        expect(saidas).toEqual(['0.25', '0.5']);
    });

    it('Aceita a fração da biblioteca, com campos sobrepostos', async () => {
        await executar([
            'Uma fração é uma estrutura com',
            '  Um número denominado numerador e',
            '  Um número denominado denominador, e',
            '  Um número denominado número de cima sob o numerador e',
            '  Um número denominado número de baixo sob o denominador.',
            'Rotina para que se vire para uma fração:',
            '  Escreva o número de cima desta fração.',
            '  Escreva o número de baixo desta fração.',
            '  Atribua 5 ao número de cima desta fração.',
            '  Escreva o numerador desta fração.',
            '  Escreva a fração.',
            'Vire para 1/48.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas.slice(0, 2)).toEqual(['1', '48']);
        expect(saidas[2]).toBe('5');
        expect(saidas[3]).not.toMatch(/número de cima/);
    });

    it('"ou" entre campos sobrepõe o campo ao anterior, ou ao campo indicado por "sob"', async () => {
        await executar([
            'Uma variável é uma estrutura com',
            '  Um número denominado endereço ou',
            '  Um número denominado deslocamento,',
            '  Um número denominado contagem ou um número denominado total sob o endereço.',
            'Atribua 7 ao endereço duma variável.',
            'Escreva o deslocamento desta variável.',
            'Escreva o total desta variável.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['7', '7']);
    });

    it('Recusa usar um campo sobreposto de outro tipo', async () => {
        await executar([
            'Uma coordenada é um número.',
            'Uma localização é uma estrutura com uma coordenada denominada x e uma coordenada denominada y.',
            'Uma caixa é uma estrutura com',
            '  Uma coordenada denominada x1, uma coordenada denominada y1, e',
            '  Uma localização denominada canto sob a x1.',
            'Escreva o canto desta caixa.',
        ]);
        expect(mensagemDeErro()).toMatch(/O campo "canto" fica sob "x1", que é de outro tipo/);
    });

    it('Recusa denominador 0 onde a fração vale um número', async () => {
        await executar(['Escreva 1/0.']);
        expect(mensagemDeErro()).toBe('Divisão por zero.');
    });
});
