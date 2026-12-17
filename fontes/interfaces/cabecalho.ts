import { ParametroRotina } from "./parametro-rotina";
import { DefinicaoRotina, UnidadeCabecalho } from "../declaracoes/rotina";

/**
 * Um cabeçalho de rotina, como
 * "Rotina para que se delimite um número para um segundo número e um terceiro número:".
 * Uma rotina pode ter vários cabeçalhos alternativos, separados por ";".
 */
export interface Cabecalho {
    rotina: DefinicaoRotina;
    /** As unidades depois de "para que se" (ou de "para que se determine se", em funções). */
    unidades: UnidadeCabecalho[];
    parametros: ParametroRotina[];
    /** O cabeçalho como escrito, para mensagens de erro. */
    texto: string;
}
