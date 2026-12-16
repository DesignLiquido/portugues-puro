/**
 * Uma função de biblioteca do sistema que "Processe" pode chamar.
 * Recebe os argumentos já avaliados e devolve o resultado, que vai para o conceito
 * depois de "retornando". Pode ser assíncrona.
 */
export type FuncaoExterna = (argumentos: any[]) => any | Promise<any>;

/** A chave de uma função externa: a biblioteca em minúsculas e o nome da função como escrito. */
export function chaveFuncaoExterna(biblioteca: string, funcao: string): string {
    return `${biblioteca.toLowerCase()}/${funcao}`;
}

/** Arredonda metades para longe do zero, como a MulDiv do Windows. */
function arredondarParaLongeDoZero(valor: number): number {
    return Math.sign(valor) * Math.round(Math.abs(valor));
}

/**
 * As funções da API do Windows que um navegador consegue fazer sem estado do sistema.
 * As demais podem ser acrescentadas em `Interpretador.funcoesExternas`.
 * A lista completa das chamadas do original está em `documentacao/api-windows.md`.
 */
export function funcoesExternasPadrao(): Map<string, FuncaoExterna> {
    return new Map<string, FuncaoExterna>([
        [chaveFuncaoExterna('kernel32.dll', 'MulDiv'), ([numero, numerador, denominador]) =>
            Number(denominador) === 0 ? -1 : arredondarParaLongeDoZero(Number(numero) * Number(numerador) / Number(denominador))],
        [chaveFuncaoExterna('kernel32.dll', 'GetTickCount'), () => Math.floor(performance.now())],
        [chaveFuncaoExterna('kernel32.dll', 'Sleep'), ([milissegundos]) =>
            new Promise(resolver => setTimeout(() => resolver(0), Math.max(0, Number(milissegundos) || 0)))],
        [chaveFuncaoExterna('kernel32.dll', 'GetLastError'), () => 0],
        // Sem som por enquanto: só confirmam, como o Windows faz quando consegue tocar.
        [chaveFuncaoExterna('kernel32.dll', 'Beep'), () => 1],
        [chaveFuncaoExterna('user32.dll', 'MessageBeep'), () => 1],
    ]);
}
