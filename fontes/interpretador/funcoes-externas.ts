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
 * Converte HSL na escala 0..240 para inteiro RGB (0x00BBGGRR),
 * compatível com `ColorHLSToRGB` sem depender de `shlwapi.dll`.
 */
function hslParaRgb(hue: number, lum: number, sat: number): number {
    const h = (((Number(hue) % 240) + 240) % 240) / 240;
    const l = Math.max(0, Math.min(240, Number(lum))) / 240;
    const s = Math.max(0, Math.min(240, Number(sat))) / 240;

    if (s === 0) {
        const cinza = Math.round(l * 255);
        return cinza | (cinza << 8) | (cinza << 16);
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hueParaCanal = (t: number): number => {
        let tt = t;
        if (tt < 0) tt += 1;
        if (tt > 1) tt -= 1;
        if (tt < 1 / 6) return p + (q - p) * 6 * tt;
        if (tt < 1 / 2) return q;
        if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
        return p;
    };

    const r = Math.round(hueParaCanal(h + 1 / 3) * 255);
    const g = Math.round(hueParaCanal(h) * 255);
    const b = Math.round(hueParaCanal(h - 1 / 3) * 255);
    return r | (g << 8) | (b << 16);
}

/**
 * Funções externas padrão suportadas pelo interpretador, incluindo módulos
 * agnósticos de plataforma (`tempo`, `sistema`, `audio`, `cores`) e os equivalentes
 * legados da API do Windows (`kernel32.dll`, `user32.dll`).
 */
export function funcoesExternasPadrao(): Map<string, FuncaoExterna> {
    const multiplicarDividir: FuncaoExterna = ([numero, numerador, denominador]) =>
        Number(denominador) === 0 ? -1 : arredondarParaLongeDoZero(Number(numero) * Number(numerador) / Number(denominador));
    const milissegundosAtuais: FuncaoExterna = () => Math.floor(performance.now());
    const aguardar: FuncaoExterna = ([milissegundos]) =>
        new Promise(resolver => setTimeout(() => resolver(0), Math.max(0, Number(milissegundos) || 0)));
    const ultimoErro: FuncaoExterna = () => 0;
    const bipe: FuncaoExterna = () => 1;

    return new Map<string, FuncaoExterna>([
        // Módulos agnósticos de plataforma (Plano 06)
        [chaveFuncaoExterna('sistema', 'multiplicar_dividir'), multiplicarDividir],
        [chaveFuncaoExterna('sistema', 'ultimo_erro'), ultimoErro],
        [chaveFuncaoExterna('tempo', 'milissegundos_atuais'), milissegundosAtuais],
        [chaveFuncaoExterna('tempo', 'aguardar'), aguardar],
        [chaveFuncaoExterna('audio', 'bipe'), bipe],
        [chaveFuncaoExterna('cores', 'hsl_para_rgb'), ([h, l, s]) => hslParaRgb(h, l, s)],

        // Equivalentes legados da API do Windows
        [chaveFuncaoExterna('kernel32.dll', 'MulDiv'), multiplicarDividir],
        [chaveFuncaoExterna('kernel32.dll', 'GetTickCount'), milissegundosAtuais],
        [chaveFuncaoExterna('kernel32.dll', 'Sleep'), aguardar],
        [chaveFuncaoExterna('kernel32.dll', 'GetLastError'), ultimoErro],
        [chaveFuncaoExterna('kernel32.dll', 'Beep'), bipe],
        [chaveFuncaoExterna('user32.dll', 'MessageBeep'), bipe],
    ]);
}
