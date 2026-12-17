import { UnidadeCabecalho } from "../declaracoes/rotina";
import { ParametroRotina } from "./parametro-rotina";

/**
 * Representa a assinatura normalizada de um cabeçalho de rotina no catálogo.
 */
export interface AssinaturaCabecalhoInterface {
    /** Identificador único da rotina à qual este cabeçalho pertence. */
    rotinaId: string;
    /** Indica se é um cabeçalho alternativo (após ';' ou cabeçalho consecutivo). */
    alternativo: boolean;
    /** Indica se é uma função decisora ("para que se determine se"). */
    eFuncao: boolean;
    /** Unidades lexicais e parâmetros do cabeçalho. */
    unidades: UnidadeCabecalho[];
    /** Parâmetros formais na ordem em que aparecem no cabeçalho. */
    parametros: ParametroRotina[];
    /** Texto original do cabeçalho, usado em diagnósticos e erros. */
    texto: string;
}
