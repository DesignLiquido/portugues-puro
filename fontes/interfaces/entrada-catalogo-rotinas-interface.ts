import { DefinicaoRotina } from "../declaracoes/rotina";
import { AssinaturaCabecalhoInterface } from "./assinatura-cabecalho-interface";

/**
 * Entrada do catálogo de rotinas, agrupando uma definição e suas assinaturas.
 */
export interface EntradaCatalogoRotinasInterface {
    /** Identificador único da rotina no programa. */
    rotinaId: string;
    /** Nó AST da definição da rotina. */
    rotina: DefinicaoRotina;
    /** Todas as assinaturas (principal e alternativas) associadas à rotina. */
    assinaturas: AssinaturaCabecalhoInterface[];
    /** Identificadores de rotinas referenciadas via "Empregue". */
    empregos: string[];
}
