/**
 * Representa um ponteiro de rotina (`Aponte para a rotina`), invocável
 * indiretamente por `Processe` ou callbacks.
 */
export interface ReferenciaRotinaInterface {
    /** Identificador único da rotina no catálogo. */
    rotinaId: string;
    /** Texto do cabeçalho associado para diagnósticos. */
    cabecalhoTexto: string;
}
