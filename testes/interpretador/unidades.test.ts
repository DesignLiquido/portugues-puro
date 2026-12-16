import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";

describe('Unidades de medida', () => {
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

    // Trecho da biblioteca original.
    const unidades = [
        'Um twip é um número.',
        'Uma polegada são 1440 twips.',
        'Um pé são 12 polegadas.',
        'Um centímetro são 254/100 polegadas.',
        'Uma unidade numérica é um número.',
        'Um quadrado são 1440 unidades numéricas.',
        'Um milissegundo é um número.',
        'Um segundo são 1000 milissegundos.',
        'Um minuto são 60 segundos.',
    ];

    it('Converte um número com unidade para a unidade de base', async () => {
        await executar([...unidades, 'Escreva 2 quadrados.', 'Escreva 1 polegada.', 'Escreva 3 twips.']);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['2880', '1440', '3']);
    });

    it('Multiplica as escalas ao longo dos tipos base', async () => {
        await executar([...unidades, 'Escreva 1 pé.', 'Escreva 2 minutos.']);
        expect(saidas).toEqual(['17280', '120000']);
    });

    it('Aceita escalas fracionárias e numerais mistos', async () => {
        await executar([...unidades, 'Escreva 100 centímetros.', 'Escreva 3+1/2 quadrados.', 'Escreva 1+84/100 quadrados.']);
        expect(saidas).toEqual(['365760', '5040', '2649.6']);
    });

    it('Aceita plurais compostos e unidades em expressões', async () => {
        await executar([...unidades, 'Escreva 5 unidades numéricas mais 1 quadrado.', 'Atribua 2 polegadas vezes 3 para um número.', 'Escreva o número.']);
        expect(saidas).toEqual(['1445', '8640']);
    });

    it('Permite chamar rotinas com quantidades, como "Ande 2 quadrados."', async () => {
        await executar([
            ...unidades,
            'Rotina para que se ande uns quadrados:',
            '  Escreva os quadrados.',
            'Ande 2 quadrados.',
            'Ande 3+1/2 quadrados.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['2880', '5040']);
    });

    it('Usa quantidades no valor de variáveis globais', async () => {
        await executar([
            'Um twip é um número.',
            'Um pixel são 15 twips.',
            'Uma largura é um número.',
            'A largura da paleta é uma largura igual a 224 pixels.',
            'Escreva a largura da paleta.',
        ]);
        expect(saidas).toEqual(['3360']);
    });

    it('Não confunde "vezes" com unidade', async () => {
        await executar(['Uma vez é um número.', 'Escreva 2 vezes 3.']);
        expect(saidas).toEqual(['6']);
    });

    it('Recusa unidades que não são números', async () => {
        await executar(['Uma caixa é uma estrutura com um número denominado largura.', 'Escreva 2 caixas.']);
        expect(mensagemDeErro()).toBe('"caixas" não é uma unidade de medida: o seu tipo não é um número.');
    });

    it('Recusa escala 0 ou com denominador 0', async () => {
        await expect(executar(['Um nada são 0 twips.'])).rejects.toThrow('A escala da unidade de medida "nada" não pode ser 0.');
        await expect(executar(['Um nada são 1/0 twips.'])).rejects.toThrow('O denominador da escala de "nada" não pode ser 0.');
    });

    it('O lexador lê numerais mistos como um número só', () => {
        const { simbolos, erros } = new Lexador().mapear(['3+1/2 e 1/2']);
        expect(erros).toEqual([]);
        expect(simbolos.map(s => [s.lexema, s.literal])).toEqual([['3+1/2', 3.5], ['e', null], ['1', 1], ['/', null], ['2', 2]]);
    });
});
