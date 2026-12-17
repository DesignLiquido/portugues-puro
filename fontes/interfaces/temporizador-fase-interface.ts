/**
 * Registra o tempo gasto em uma fase do pipeline de compilação/interpretação.
 */
export interface TemporizadorFaseInterface {
    /** Nome descritivo da fase executada. */
    fase: string;
    /** Duração medida em milissegundos. */
    duracaoMs: number;
}
