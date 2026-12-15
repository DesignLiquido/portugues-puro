import { VisitanteComumInterface } from "../interfaces/visitante-comum-interface";
import { Declaracao } from "./declaracao";

/*
 * Em Português Puro, assim como em Plain English, repetições não são blocos:
 * são marcações em uma sequência de declarações.
 *
 *   Itere.                               <- início da repetição
 *     Se o texto for "c", pare.          <- vai para depois do último "Reitere"
 *     Se o texto for "b", reitere.       <- volta para o "Itere" anterior
 *     Atribua "b" para o texto.
 *   Reitere.
 *   Escreva "fim".                       <- destino do "Pare"
 *
 * - "Reitere" volta para o "Itere" mais próximo antes dele.
 *   Se não houver nenhum, volta para o início do programa.
 * - "Pare" vai para a declaração seguinte ao último "Reitere".
 *   Se não houver nenhum "Reitere" depois do "Pare", encerra o programa.
 * - "Retorne" encerra o programa.
 */

/** Marca o início de uma repetição. */
export class Itere extends Declaracao {
    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoItere(this);
    }
}

/** Volta para o "Itere" mais próximo antes desta declaração. */
export class Reitere extends Declaracao {
    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoReitere(this);
    }
}

/** Interrompe a repetição, seguindo para depois do último "Reitere". */
export class Pare extends Declaracao {
    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoPare(this);
    }
}

/** Encerra a execução. */
export class Retorne extends Declaracao {
    async aceitar(visitante: VisitanteComumInterface): Promise<any> {
        return await visitante.visitarDeclaracaoRetorne(this);
    }
}
