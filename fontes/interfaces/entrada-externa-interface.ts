/**
 * Representa uma função externa de biblioteca dinâmica (`DLL`) referenciada
 * no programa por declarações `Processe`, usada em diagnósticos e no futuro
 * mapeamento `declare` do backend LLVM.
 */
export interface EntradaExternaInterface {
    /** Nome da biblioteca dinâmica (ex.: "kernel32.dll"). */
    biblioteca: string;
    /** Nome da função exportada (ex.: "MulDiv"). */
    funcao: string;
    /** Quantidade de argumentos observada na chamada. */
    aridade: number;
    /** Linha onde a chamada externa aparece. */
    linha: number;
}
