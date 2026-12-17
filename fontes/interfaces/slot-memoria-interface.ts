/**
 * Representa uma célula endereçável de memória no interpretador AST,
 * permitindo semântica uniforme de L-value, ponteiros e isolamento (`Isole`),
 * equivalente a `alloca` / `load` / `store` no futuro backend LLVM.
 */
export interface SlotMemoriaInterface {
    /** Endereço lógico único do slot no espaço de execução. */
    endereco: number;
    /** Nome do tipo associado ao slot. */
    tipo: string;
    /** Valor armazenado no slot (ou endereço lógico quando ponteiro). */
    valor: any;
    /** Indica se o slot foi isolado por valor (`Isole`). */
    isolado?: boolean;
}
