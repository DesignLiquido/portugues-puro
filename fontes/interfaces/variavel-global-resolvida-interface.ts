import { InformacaoTipoInterface } from "./informacao-tipo-interface";

/**
 * Representa uma variável global resolvida na pré-passagem semântica.
 */
export interface VariavelGlobalResolvidaInterface {
    /** Nome completo da variável global em minúsculas. */
    nomeCompleto: string;
    /** Nome resumido (última palavra ou identificador curto) quando aplicável. */
    nomeResumido: string;
    /** Tipo resolvido da variável global. */
    tipo: InformacaoTipoInterface;
    /** Valor constante inicial avaliado na pré-passagem, quando presente. */
    valorInicial?: any;
    /** Linha da declaração no código-fonte. */
    linha: number;
}
