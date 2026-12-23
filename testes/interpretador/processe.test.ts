import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { Interpretador } from "../../fontes/interpretador/interpretador";
import { chaveFuncaoExterna } from "../../fontes/interpretador/funcoes-externas";

describe('Processe', () => {
    let saidas: string[];
    let interpretador: Interpretador;

    const executar = async (linhas: string[]) => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        const { simbolos } = new Lexador().mapear(linhas);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
    };

    const mensagemDeErro = () => interpretador.erros[0]?.erroInterno?.message;

    it('Chama MulDiv com argumentos em várias linhas e comentários, como na biblioteca original', async () => {
        await executar([
            'Uma fração é uma estrutura com um número denominado numerador e um número denominado denominador.',
            'Atribua 7 para o numerador desta fração.',
            'Atribua 2 para o denominador desta fração.',
            'Atribua 5 para um número.',
            'Processe "kernel32.dll" "MulDiv" com \\ Multiplica e divide.',
            '  \\ Documentação: -> https://learn.microsoft.com/',
            '    O número [nNumber]',
            '    e O numerador desta fração [nNumerator]',
            '    e O denominador desta fração [nDenominator]',
            'Retornando o número.',
            'Escreva o número.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['18']);
    });

    it('Arredonda metades para longe do zero e devolve -1 na divisão por zero', async () => {
        await executar([
            'Processe "kernel32.dll" "MulDiv" com -5 e 1 e 2 retornando um número.',
            'Escreva o número.',
            'Processe "kernel32.dll" "MulDiv" usando 5 e 1 e 0 retornando o número.',
            'Escreva o número.',
        ]);
        expect(saidas).toEqual(['-3', '-1']);
    });

    it('Guarda o resultado em um conceito novo com "denominado"', async () => {
        await executar([
            'Processe "kernel32.dll" "GetLastError" retornando um número denominado status de erro.',
            'Escreva o status de erro.',
        ]);
        expect(saidas).toEqual(['0']);
    });

    it('Aceita "recebendo" e "obtendo", e chamadas sem argumentos nem resultado', async () => {
        await executar([
            'Processe "kernel32.dll" "GetTickCount" recebendo um número.',
            'Processe "user32.dll" "MessageBeep" com 0 obtendo uma contagem.',
            'Processe "kernel32.dll" "Beep".',
            'Escreva a contagem.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['1']);
    });

    it('Dispensa "retornando" quando o resultado não interessa', async () => {
        const chamadas: any[][] = [];
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        interpretador.funcoesExternas.set(chaveFuncaoExterna('gdi32.dll', 'Pie'), (argumentos) => { chamadas.push(argumentos); return 1; });
        const { simbolos } = new Lexador().mapear([
            'Atribua 339 para um número.',
            'Processe "gdi32.dll" "Pie" com 0 e 40 e 40 e 360 e 360 e 360 e 200 e o número e 120.',
        ]);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
        expect(interpretador.erros).toEqual([]);
        expect(chamadas).toEqual([[0, 40, 40, 360, 360, 360, 200, 339, 120]]);
    });

    it('Usa funções externas acrescentadas por quem usa o interpretador', async () => {
        saidas = [];
        interpretador = new Interpretador((saida: string) => saidas.push(saida));
        interpretador.funcoesExternas.set(chaveFuncaoExterna('User32.DLL', 'GetKeyState'), ([tecla]) => tecla * 2);
        const { simbolos } = new Lexador().mapear([
            'Processe "user32.dll" "GetKeyState" com 21 retornando um número.',
            'Escreva o número.',
        ]);
        await interpretador.interpretar(new AvaliadorSintatico().analisar(simbolos));
        expect(saidas).toEqual(['42']);
    });

    it('Informa quando a função não está disponível', async () => {
        await executar(['Processe "user32.dll" "ShowWindow" com 0 e 6.']);
        expect(mensagemDeErro()).toBe('A função "ShowWindow" da biblioteca "user32.dll" não está disponível neste interpretador.');
    });

    it('Lê a forma indireta, mas não executa código nativo', async () => {
        await executar(['Atribua 0 para um ponteiro.', 'Processe o ponteiro com 1 retornando um número.']);
        expect(mensagemDeErro()).toMatch(/com um ponteiro chama código nativo/);
    });

    it('Exige o nome da função depois do nome da biblioteca', async () => {
        await expect(executar(['Processe "kernel32.dll" com 1.'])).rejects.toThrow(/Esperado o nome da função, entre aspas/);
    });

    it('Suporta módulos agnósticos de plataforma (sistema, tempo, audio, cores)', async () => {
        await executar([
            'Processe "sistema" "multiplicar_dividir" com 5 e 7 e 2 retornando um número.',
            'Escreva o número para a saída padrão.',
            'Processe "sistema" "ultimo_erro" retornando um número denominado erro.',
            'Escreva o erro no console.',
            'Processe "tempo" "milissegundos_atuais" retornando um número denominado agora.',
            'Processe "audio" "bipe" com 264 e 100 obtendo uma contagem.',
            'Escreva a contagem para StdOut.',
            'Processe "cores" "hsl_para_rgb" com 0 e 120 e 240 retornando uma cor.',
            'Escreva a cor.',
            'Processe "cores" "hsl_para_rgb" com 80 e 120 e 240 retornando uma segunda cor.',
            'Escreva a segunda cor.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['18', '0', '1', '255', '65280']);
    });

    it('Aceita codificação UTF-8 opcional e mantém windows-1252 por padrão', async () => {
        saidas = [];
        const { simbolos } = new Lexador().mapear([
            'O caractere especial é um texto igual a $C3A1.',
            'Escreva o caractere especial.',
        ]);
        const declaracoes = new AvaliadorSintatico().analisar(simbolos);

        const interpWin = new Interpretador((s: string) => saidas.push(s));
        await interpWin.interpretar(declaracoes);

        const interpUtf8 = new Interpretador((s: string) => saidas.push(s), { codificacao: 'utf-8' });
        await interpUtf8.interpretar(declaracoes);

        expect(saidas).toEqual(['Ã¡', 'á']);
    });

    it('Suporta a sintaxe "Chame a função ... da biblioteca ... solicitando ..."', async () => {
        await executar([
            'Chame a função "multiplicar_dividir" da biblioteca "sistema" com 5 e 7 e 2 solicitando um número.',
            'Escreva o número para a saída padrão.',
            'Chame a função "hsl_para_rgb" da biblioteca "cores" com 0 e 120 e 240 solicitando uma cor.',
            'Escreva a cor.',
        ]);
        expect(interpretador.erros).toEqual([]);
        expect(saidas).toEqual(['18', '255']);
    });
});
