import { Construto } from "../construtos/construto";
import { Cabecalho } from "../declaracoes/rotina";

/**
 * Representação canônica de uma chamada já resolvida para uma rotina específica,
 * com argumentos ordenados segundo os parâmetros formais do cabeçalho.
 */
export interface ChamadaCanonicaInterface {
    /** Identificador único da rotina alvo. */
    rotinaId: string;
    /** Cabeçalho específico que casou com a invocação. */
    cabecalho: Cabecalho;
    /** Expressões de argumento na mesma ordem dos parâmetros do cabeçalho. */
    argumentos: Construto[];
    /** Indica se a chamada de decisora foi negada ("não ..."). */
    negada?: boolean;
}
