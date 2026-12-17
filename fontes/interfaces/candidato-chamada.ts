import { Construto } from "../construtos/construto";
import { Cabecalho } from "./cabecalho";

/**
 * Uma rotina que corresponde à frase da chamada, com os argumentos
 * na mesma ordem dos parâmetros do cabeçalho.
 */
export interface CandidatoChamada {
    cabecalho: Cabecalho;
    argumentos: Construto[];
}
